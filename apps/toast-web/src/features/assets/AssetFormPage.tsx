import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import type {
  AssetPayload,
  AssetTypeFieldDef,
  CustomFields,
  CustomFieldValue,
  OwnerType,
  PhysicalAsset,
  Sector,
  Team,
} from '@abritek/toast-shared';

import { useAssetTypes } from '@/features/asset-types';
import { AssetAttachmentsCard } from '@/features/attachments';
import { useAuth } from '@/features/auth';
import { AssetSoftwareCard } from '@/features/software';
import { AssetTasksCard } from '@/features/tasks';
import { defaultTeam, useTeams } from '@/features/teams';
import {
  attachmentsPath,
  createAsset,
  getAsset,
  listFieldDefs,
  updateAsset,
} from '@/shared/api/api';
import { usePageTitle } from '@/shared/hooks';
import { OWNER_TYPE_OPTIONS, SECTOR_OPTIONS, typeOptions } from '@/shared/labels';
import { Combobox } from '@/shared/ui/Combobox';
import { DateInput } from '@/shared/ui/DateInput';
import { Field } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast-context';

import { AssetHistoryPanel } from './AssetHistoryPanel';

type FormState = {
  identifier: string;
  typeId: string;
  teamId: string;
  brand: string;
  model: string;
  purchaseDate: string;
  supplier: string;
  priceInput: string;
  ownerType: OwnerType;
  ownerEmployee: string;
  ownerSector: Sector | '';
  warrantyEndDate: string;
  prextraInvoice: string;
  serialNumber: string;
  label: string;
  /** Per-def input state — strings for TEXT/NUMBER/SELECT, booleans for BOOLEAN. */
  customInputs: Record<string, string | boolean>;
};

function makeEmptyState(defaultTypeId: string): FormState {
  return {
    identifier: '',
    typeId: defaultTypeId,
    teamId: '',
    brand: '',
    model: '',
    purchaseDate: '',
    supplier: '',
    priceInput: '',
    ownerType: 'EMPLOYEE',
    ownerEmployee: '',
    ownerSector: '',
    warrantyEndDate: '',
    prextraInvoice: '',
    serialNumber: '',
    label: '',
    customInputs: {},
  };
}

function fromAsset(a: PhysicalAsset): FormState {
  return {
    identifier: a.identifier,
    typeId: a.typeId,
    teamId: a.teamId ?? '',
    brand: a.brand,
    model: a.model,
    purchaseDate: a.purchaseDate.slice(0, 10),
    supplier: a.supplier,
    priceInput: (a.priceCents / 100).toFixed(2),
    ownerType: a.ownerType,
    ownerEmployee: a.ownerEmployee ?? '',
    ownerSector: a.ownerSector ?? '',
    warrantyEndDate: a.warrantyEndDate ? a.warrantyEndDate.slice(0, 10) : '',
    prextraInvoice: a.prextraInvoice ?? '',
    serialNumber: a.serialNumber ?? '',
    label: a.label ?? '',
    customInputs: customValuesToInputs(a.customFields),
  };
}

function customValuesToInputs(values: CustomFields): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const [k, v] of Object.entries(values)) {
    if (v === null || v === undefined) continue;
    out[k] = typeof v === 'boolean' ? v : String(v);
  }
  return out;
}

function inputsToCustomFields(
  defs: AssetTypeFieldDef[],
  inputs: Record<string, string | boolean>,
): CustomFields {
  const out: CustomFields = {};
  for (const def of defs) {
    const raw = inputs[def.key];
    let value: CustomFieldValue = null;
    if (def.kind === 'BOOLEAN') {
      value = typeof raw === 'boolean' ? raw : false;
    } else if (raw === undefined || raw === '' || raw === null) {
      value = null;
    } else if (def.kind === 'NUMBER') {
      const num = Number(String(raw).replace(',', '.'));
      value = Number.isFinite(num) ? num : null;
    } else {
      value = String(raw);
    }
    out[def.key] = value;
  }
  return out;
}

function toPayload(s: FormState, defs: AssetTypeFieldDef[]): AssetPayload {
  const priceCents = Math.round(parseFloat(s.priceInput.replace(',', '.')) * 100);
  return {
    identifier: s.identifier.trim(),
    typeId: s.typeId,
    teamId: s.teamId,
    brand: s.brand.trim(),
    model: s.model.trim(),
    purchaseDate: s.purchaseDate,
    supplier: s.supplier.trim(),
    priceCents,
    ownerType: s.ownerType,
    ownerEmployee: s.ownerType === 'EMPLOYEE' ? s.ownerEmployee.trim() || null : null,
    ownerSector: s.ownerType === 'SECTOR' ? s.ownerSector || null : null,
    warrantyEndDate: s.warrantyEndDate || null,
    prextraInvoice: s.prextraInvoice.trim() || null,
    serialNumber: s.serialNumber.trim() || null,
    label: s.label.trim() || null,
    customFields: inputsToCustomFields(defs, s.customInputs),
  };
}

export function AssetFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { types } = useAssetTypes();
  const { user, hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('PHYSICAL_ASSET_MANAGE');
  /** Readers can open the sheet (tasks, software, files, history) but not edit it. */
  const readOnly = isEdit && !canManage;
  const { teams, byId: teamById, options: teamOptions } = useTeams();
  const typeOpts = useMemo(() => typeOptions(types), [types]);
  const defaultTypeId = types[0]?.id ?? '';
  const [historyTick, setHistoryTick] = useState(0);
  const [tab, setTab] = useState<'info' | 'tasks' | 'software' | 'attachments' | 'history'>('info');

  const [state, setState] = useState<FormState>(() => makeEmptyState(defaultTypeId));
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assetCreatedAt, setAssetCreatedAt] = useState<string | null>(null);
  const [defs, setDefs] = useState<AssetTypeFieldDef[]>([]);
  const [defsLoading, setDefsLoading] = useState(false);
  const [loadedTypeId, setLoadedTypeId] = useState<string | null>(null);
  /** Saved team, not the form's: it decides who may manage the tasks. */
  const [savedTeamId, setSavedTeamId] = useState<string | null>(null);
  /** The user picked an owner: stop applying the team's default over it. */
  const ownerTouched = useRef(false);

  const pickTeam = useCallback(
    (team: Team | undefined) =>
      setState((s) => ({
        ...s,
        teamId: team?.id ?? '',
        ownerType:
          !isEdit && !ownerTouched.current && team?.defaultOwnerType
            ? team.defaultOwnerType
            : s.ownerType,
      })),
    [isEdit],
  );

  // Teams may arrive after the first render; never override a team already picked.
  const teamToPreselect = isEdit ? undefined : defaultTeam(teams, user?.id);
  const preselected = useRef(false);
  useEffect(() => {
    if (!teamToPreselect || preselected.current) return;
    preselected.current = true;
    if (!state.teamId) pickTeam(teamToPreselect);
  }, [teamToPreselect, state.teamId, pickTeam]);

  useEffect(() => {
    if (!id) {
      // Once the types list arrives, make sure the form has a real default.
      setState((s) => (s.typeId ? s : { ...s, typeId: defaultTypeId }));
      return;
    }
    setLoading(true);
    getAsset(id)
      .then((a) => {
        setState(fromAsset(a));
        setAssetCreatedAt(a.createdAt);
        setLoadedTypeId(a.typeId);
        setSavedTeamId(a.teamId);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, defaultTypeId]);

  useEffect(() => {
    if (!state.typeId) {
      setDefs([]);
      return;
    }
    setDefsLoading(true);
    listFieldDefs(state.typeId)
      .then((d) => {
        setDefs(d);
        if (loadedTypeId !== null && loadedTypeId !== state.typeId) {
          setState((s) => ({ ...s, customInputs: {} }));
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setDefsLoading(false));
  }, [state.typeId, loadedTypeId]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setState((s) => ({ ...s, [key]: value }));

  const setCustom = (key: string, value: string | boolean) =>
    setState((s) => ({ ...s, customInputs: { ...s.customInputs, [key]: value } }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = toPayload(state, defs);
      if (id) {
        await updateAsset(id, payload);
        toast.success(`Actif ${payload.identifier} enregistré.`);
      } else {
        await createAsset(payload);
        toast.success(`Actif ${payload.identifier} créé.`);
      }
      void navigate('/assets');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  usePageTitle(isEdit ? state.identifier || 'Actif' : 'Nouvel actif');

  const sortedDefs = useMemo(
    () => [...defs].sort((a, b) => a.order - b.order || a.key.localeCompare(b.key)),
    [defs],
  );

  if (loading) {
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>
            {isEdit
              ? readOnly
                ? state.identifier || 'Actif'
                : 'Modifier l’actif'
              : 'Nouvel actif'}
          </h1>
          <p>
            {isEdit
              ? readOnly
                ? 'Consultation de l’actif physique (lecture seule).'
                : 'Modifier les informations de l’actif physique.'
              : 'Renseigner les champs obligatoires pour créer un actif.'}
          </p>
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      {isEdit && (
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'info'}
            className={`tabs__tab ${tab === 'info' ? 'is-active' : ''}`}
            onClick={() => setTab('info')}
          >
            Informations
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tasks'}
            className={`tabs__tab ${tab === 'tasks' ? 'is-active' : ''}`}
            onClick={() => setTab('tasks')}
          >
            Tâches
          </button>
          {hasPermission('SOFTWARE_ASSET_READ') && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'software'}
              className={`tabs__tab ${tab === 'software' ? 'is-active' : ''}`}
              onClick={() => setTab('software')}
            >
              Logiciels
            </button>
          )}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'attachments'}
            className={`tabs__tab ${tab === 'attachments' ? 'is-active' : ''}`}
            onClick={() => setTab('attachments')}
          >
            Pièces jointes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            className={`tabs__tab ${tab === 'history' ? 'is-active' : ''}`}
            onClick={() => setTab('history')}
          >
            Historique
          </button>
        </div>
      )}

      {(!isEdit || tab === 'info') && (
        <form onSubmit={onSubmit}>
          <div className="card">
            <div className="card__body">
              <fieldset disabled={readOnly} className="fieldset-plain">
                <section className="form-section">
                  <div className="form-section__title">Identification</div>
                  <div className="field-row">
                    <Field label="Identifiant (étiquette)" required>
                      <input
                        className="input input--mono"
                        value={state.identifier}
                        onChange={(e) => set('identifier', e.target.value)}
                        required
                        maxLength={64}
                      />
                    </Field>
                    <Field label="Type d’item" required>
                      <Combobox<string>
                        value={state.typeId}
                        onChange={(v) => v && set('typeId', v)}
                        options={typeOpts}
                        placeholder="Choisir un type…"
                        required
                      />
                    </Field>
                  </div>
                  <div className="field-row field-row--3">
                    <Field
                      label="Équipe"
                      required
                      hint={
                        teams.length === 0
                          ? 'Aucune équipe : un administrateur doit d’abord en créer une.'
                          : undefined
                      }
                    >
                      <Combobox<string>
                        value={state.teamId}
                        onChange={(v) => pickTeam(teamById.get(v))}
                        options={teamOptions}
                        placeholder="Choisir une équipe…"
                        required
                      />
                    </Field>
                    <Field label="Marque" required>
                      <input
                        className="input"
                        value={state.brand}
                        onChange={(e) => set('brand', e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Modèle" required>
                      <input
                        className="input"
                        value={state.model}
                        onChange={(e) => set('model', e.target.value)}
                        required
                      />
                    </Field>
                  </div>
                </section>

                <section className="form-section">
                  <div className="form-section__title">Achat</div>
                  <div className="field-row--3 field-row">
                    <Field label="Date d’achat" required>
                      <DateInput
                        value={state.purchaseDate}
                        onChange={(e) => set('purchaseDate', e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Fournisseur" required>
                      <input
                        className="input"
                        value={state.supplier}
                        onChange={(e) => set('supplier', e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Prix (CAD)" required>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        className="input"
                        value={state.priceInput}
                        onChange={(e) => set('priceInput', e.target.value)}
                        required
                      />
                    </Field>
                  </div>
                </section>

                <section className="form-section">
                  <div className="form-section__title">Propriétaire</div>
                  <div className="field-row">
                    <Field label="Type de propriétaire" required>
                      <Combobox<OwnerType>
                        value={state.ownerType}
                        onChange={(v) => {
                          if (!v) return;
                          ownerTouched.current = true;
                          set('ownerType', v);
                        }}
                        options={OWNER_TYPE_OPTIONS}
                        placeholder="Choisir un type de propriétaire…"
                        required
                      />
                    </Field>
                    {state.ownerType === 'EMPLOYEE' ? (
                      <Field
                        label="Employé"
                        required
                        hint="La liste d’employés viendra remplacer ce champ texte."
                      >
                        <input
                          className="input"
                          value={state.ownerEmployee}
                          onChange={(e) => {
                            ownerTouched.current = true;
                            set('ownerEmployee', e.target.value);
                          }}
                          required
                        />
                      </Field>
                    ) : (
                      <Field label="Secteur" required>
                        <Combobox<Sector>
                          value={state.ownerSector}
                          onChange={(v) => {
                            ownerTouched.current = true;
                            set('ownerSector', v);
                          }}
                          options={SECTOR_OPTIONS}
                          placeholder="Choisir un secteur…"
                          required
                        />
                      </Field>
                    )}
                  </div>
                </section>

                {sortedDefs.length > 0 && (
                  <section className="form-section">
                    <div className="form-section__title">Champs personnalisés</div>
                    {defsLoading ? (
                      <div className="empty">
                        <span className="spinner" />
                      </div>
                    ) : (
                      <div className="field-row">
                        {sortedDefs.map((def) => (
                          <CustomFieldInput
                            key={def.id}
                            def={def}
                            value={state.customInputs[def.key]}
                            onChange={(v) => setCustom(def.key, v)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}

                <section className="form-section">
                  <div className="form-section__title">Informations facultatives</div>
                  <div className="field-row">
                    <Field label="Date de fin de garantie">
                      <DateInput
                        value={state.warrantyEndDate}
                        onChange={(e) => set('warrantyEndDate', e.target.value)}
                      />
                    </Field>
                    <Field label="Numéro de facture Prextra">
                      <input
                        className="input"
                        value={state.prextraInvoice}
                        onChange={(e) => set('prextraInvoice', e.target.value)}
                      />
                    </Field>
                  </div>
                  <div className="field-row">
                    <Field label="Numéro de série">
                      <input
                        className="input input--mono"
                        value={state.serialNumber}
                        onChange={(e) => set('serialNumber', e.target.value)}
                      />
                    </Field>
                    <Field label="Libellé" hint="Nom parlant, ex. « Hyperviseur principal »">
                      <input
                        className="input"
                        value={state.label}
                        onChange={(e) => set('label', e.target.value)}
                      />
                    </Field>
                  </div>
                </section>
              </fieldset>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => navigate('/assets')}
                  disabled={saving}
                >
                  {readOnly ? 'Retour à la liste' : 'Annuler'}
                </button>
                {!readOnly && (
                  <div className="form-actions__right">
                    <button type="submit" className="btn btn--primary" disabled={saving}>
                      {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Créer l’actif'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {isEdit && tab === 'tasks' && id && state.typeId && (
        <div className="card">
          <div className="card__body">
            <AssetTasksCard
              assetId={id}
              typeId={state.typeId}
              assetTeamId={savedTeamId}
              onHistoryShouldRefresh={() => setHistoryTick((n) => n + 1)}
            />
          </div>
        </div>
      )}

      {isEdit && tab === 'software' && id && (
        <div className="card">
          <div className="card__body">
            <AssetSoftwareCard assetId={id} />
          </div>
        </div>
      )}

      {isEdit && tab === 'attachments' && id && (
        <div className="card">
          <div className="card__body">
            <AssetAttachmentsCard
              basePath={attachmentsPath('physical', id)}
              canManage={hasPermission('PHYSICAL_ASSET_MANAGE')}
              onHistoryShouldRefresh={() => setHistoryTick((n) => n + 1)}
            />
          </div>
        </div>
      )}

      {isEdit && tab === 'history' && id && assetCreatedAt && (
        <div className="card">
          <div className="card__body">
            <AssetHistoryPanel
              assetId={id}
              assetCreatedAt={assetCreatedAt}
              customDefs={defs}
              refreshKey={historyTick}
            />
          </div>
        </div>
      )}
    </>
  );
}

function CustomFieldInput({
  def,
  value,
  onChange,
}: {
  def: AssetTypeFieldDef;
  value: string | boolean | undefined;
  onChange: (v: string | boolean) => void;
}) {
  if (def.kind === 'BOOLEAN') {
    return (
      <Field label={def.label} required={def.required}>
        <label className="check">
          <input
            type="checkbox"
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
          />
          {def.label}
        </label>
      </Field>
    );
  }

  if (def.kind === 'SELECT') {
    return (
      <Field label={def.label} required={def.required}>
        <Combobox<string>
          value={typeof value === 'string' ? value : ''}
          onChange={(v) => onChange(v)}
          options={def.options}
          placeholder="Choisir…"
          required={def.required}
        />
      </Field>
    );
  }

  if (def.kind === 'NUMBER') {
    return (
      <Field label={def.label} required={def.required}>
        <input
          type="number"
          step="any"
          className="input"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          required={def.required}
        />
      </Field>
    );
  }

  return (
    <Field label={def.label} required={def.required}>
      <input
        type="text"
        className="input"
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        required={def.required}
      />
    </Field>
  );
}
