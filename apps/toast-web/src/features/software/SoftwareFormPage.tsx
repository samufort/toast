import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import type {
  BillingPeriod,
  LicenseType,
  OwnerType,
  RecurrenceUnit,
  Sector,
  SoftwareAsset,
  SoftwareCategory,
  SoftwarePayload,
} from '@abritek/toast-shared';

import { AssetAttachmentsCard } from '@/features/attachments';
import { useAuth } from '@/features/auth';
import { defaultTeam, useTeams } from '@/features/teams';
import {
  attachmentsPath,
  createSoftware,
  getSoftware,
  renewSoftware,
  updateSoftware,
} from '@/shared/api/api';
import { usePageTitle } from '@/shared/hooks';
import {
  BILLING_PERIOD_OPTIONS,
  formatLicenceTerm,
  formatPrice,
  formatSeats,
  LICENSE_TYPE_OPTIONS,
  OWNER_TYPE_OPTIONS,
  RECURRENCE_UNIT_OPTIONS,
  SECTOR_OPTIONS,
  SOFTWARE_CATEGORY_OPTIONS,
} from '@/shared/labels';
import { Badge } from '@/shared/ui/Badge';
import { Combobox } from '@/shared/ui/Combobox';
import { DateInput } from '@/shared/ui/DateInput';
import { Field } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast-context';

import { ExpiryBadge } from './ExpiryBadge';
import { SoftwareHistoryPanel } from './SoftwareHistoryPanel';
import { SoftwareInstallationsCard } from './SoftwareInstallationsCard';

type FormState = {
  name: string;
  publisher: string;
  version: string;
  teamId: string;
  category: SoftwareCategory | '';
  licenseType: LicenseType | '';
  seatsInput: string;
  unlimited: boolean;
  licenseKey: string;
  purchaseDate: string;
  expiryDate: string;
  renewalInterval: string;
  renewalUnit: RecurrenceUnit | '';
  autoRenew: boolean;
  priceInput: string;
  billingPeriod: BillingPeriod;
  supplier: string;
  prextraInvoice: string;
  ownerType: OwnerType | '';
  ownerEmployee: string;
  ownerSector: Sector | '';
  notes: string;
};

const EMPTY: FormState = {
  name: '',
  publisher: '',
  version: '',
  teamId: '',
  category: '',
  licenseType: 'SUBSCRIPTION',
  seatsInput: '',
  unlimited: false,
  licenseKey: '',
  purchaseDate: '',
  expiryDate: '',
  renewalInterval: '',
  renewalUnit: '',
  autoRenew: false,
  priceInput: '',
  billingPeriod: 'YEARLY',
  supplier: '',
  prextraInvoice: '',
  ownerType: '',
  ownerEmployee: '',
  ownerSector: '',
  notes: '',
};

function fromSoftware(s: SoftwareAsset): FormState {
  return {
    name: s.name,
    publisher: s.publisher,
    version: s.version ?? '',
    teamId: s.teamId ?? '',
    category: s.category,
    licenseType: s.licenseType,
    seatsInput: s.seats === null ? '' : String(s.seats),
    unlimited: s.seats === null,
    licenseKey: s.licenseKey ?? '',
    purchaseDate: s.purchaseDate ? s.purchaseDate.slice(0, 10) : '',
    expiryDate: s.expiryDate ? s.expiryDate.slice(0, 10) : '',
    renewalInterval: s.renewalInterval === null ? '' : String(s.renewalInterval),
    renewalUnit: s.renewalUnit ?? '',
    autoRenew: s.autoRenew,
    priceInput: s.priceCents ? (s.priceCents / 100).toFixed(2) : '',
    billingPeriod: s.billingPeriod,
    supplier: s.supplier ?? '',
    prextraInvoice: s.prextraInvoice ?? '',
    ownerType: s.ownerType ?? '',
    ownerEmployee: s.ownerEmployee ?? '',
    ownerSector: s.ownerSector ?? '',
    notes: s.notes ?? '',
  };
}

function toPayload(s: FormState): SoftwarePayload {
  const price = s.priceInput.trim()
    ? Math.round(parseFloat(s.priceInput.replace(',', '.')) * 100)
    : 0;
  return {
    name: s.name.trim(),
    publisher: s.publisher.trim(),
    version: s.version.trim() || null,
    teamId: s.teamId,
    category: s.category as SoftwareCategory,
    licenseType: s.licenseType as LicenseType,
    seats: s.unlimited || !s.seatsInput.trim() ? null : Number(s.seatsInput),
    licenseKey: s.licenseKey.trim() || null,
    purchaseDate: s.purchaseDate || null,
    expiryDate: s.expiryDate || null,
    renewalInterval: s.renewalInterval.trim() ? Number(s.renewalInterval) : null,
    renewalUnit: s.renewalUnit || null,
    autoRenew: s.autoRenew,
    priceCents: Number.isFinite(price) ? price : 0,
    billingPeriod: s.billingPeriod,
    supplier: s.supplier.trim() || null,
    prextraInvoice: s.prextraInvoice.trim() || null,
    ownerType: s.ownerType || null,
    ownerEmployee: s.ownerType === 'EMPLOYEE' ? s.ownerEmployee.trim() || null : null,
    ownerSector: s.ownerType === 'SECTOR' ? s.ownerSector || null : null,
    notes: s.notes.trim() || null,
  };
}

type Tab = 'info' | 'installations' | 'attachments' | 'history';

export function SoftwareFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const { teams, options: teamOptions } = useTeams();
  const canManage = hasPermission('SOFTWARE_ASSET_MANAGE');
  const canReadAssets = hasPermission('PHYSICAL_ASSET_READ');
  const toast = useToast();

  const [tab, setTab] = useState<Tab>('info');
  const [state, setState] = useState<FormState>(EMPTY);
  const [software, setSoftware] = useState<SoftwareAsset | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyTick, setHistoryTick] = useState(0);
  const [showKey, setShowKey] = useState(false);
  const [renewing, setRenewing] = useState(false);

  const onRenew = async () => {
    if (!id) return;
    setRenewing(true);
    setError(null);
    try {
      const updated = await renewSoftware(id);
      setSoftware(updated);
      setState(fromSoftware(updated));
      setHistoryTick((n) => n + 1);
      toast.success(
        `Renouvelée : nouvelle échéance le ${updated.expiryDate ? updated.expiryDate.slice(0, 10) : '—'}.`,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRenewing(false);
    }
  };

  const load = (softwareId: string) =>
    getSoftware(softwareId)
      .then((s) => {
        setSoftware(s);
        setState(fromSoftware(s));
      })
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    void load(id).finally(() => setLoading(false));
  }, [id]);

  // Teams may arrive after the first render; never override a team already picked.
  const teamToPreselect = isEdit ? undefined : defaultTeam(teams, user?.id)?.id;
  const preselected = useRef(false);
  useEffect(() => {
    if (!teamToPreselect || preselected.current) return;
    preselected.current = true;
    setState((s) => (s.teamId ? s : { ...s, teamId: teamToPreselect }));
  }, [teamToPreselect]);

  usePageTitle(isEdit ? (software?.name ?? 'Logiciel') : 'Nouveau logiciel');

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setState((s) => ({ ...s, [key]: value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!state.category || !state.licenseType) {
      setError('La catégorie et le type de licence sont requis.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const payload = toPayload(state);
      if (id) {
        const updated = await updateSoftware(id, payload);
        setSoftware(updated);
        setState(fromSoftware(updated));
        setHistoryTick((n) => n + 1);
        toast.success(`${updated.name} enregistré.`);
      } else {
        const created = await createSoftware(payload);
        toast.success(
          `${created.name} créé. Vous pouvez maintenant enregistrer ses installations.`,
        );
        void navigate(`/software/${created.id}/edit`);
        return;
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  }

  const seats = software ? formatSeats(software._count.installations, software.seats) : null;
  const readOnly = !canManage;

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>{isEdit ? (software?.name ?? 'Logiciel') : 'Nouveau logiciel'}</h1>
          <p>
            {isEdit && software ? (
              <>
                {software.publisher}
                {software.version && ` · ${software.version}`}
                {' · '}
                <ExpiryBadge expiryDate={software.expiryDate} autoRenew={software.autoRenew} />
                {(software.renewalInterval || software.autoRenew) && (
                  <>
                    {' '}
                    ·{' '}
                    {formatLicenceTerm(
                      software.renewalInterval,
                      software.renewalUnit,
                      software.autoRenew,
                    )}
                  </>
                )}
                {software.seatCostCents > 0 && (
                  <>
                    {' · '}
                    Coût total {formatPrice(software.priceCents + software.seatCostCents)}
                    <span className="muted">
                      {' '}
                      (licence {formatPrice(software.priceCents)} + postes{' '}
                      {formatPrice(software.seatCostCents)})
                    </span>
                  </>
                )}
                {seats && (
                  <>
                    {' · '}
                    {seats.text} {software.seats === null ? '' : 'postes'}
                    {seats.over && (
                      <>
                        {' '}
                        <Badge tone="danger">Dépassement</Badge>
                      </>
                    )}
                  </>
                )}
              </>
            ) : (
              'Enregistrer une licence, un abonnement ou un logiciel libre.'
            )}
          </p>
        </div>
        {isEdit && canManage && software?.renewalInterval && software.renewalUnit && (
          <div className="page-header__actions">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={renewing}
              title="Avance l’échéance d’une période de renouvellement et l’inscrit à l’historique"
              onClick={() => void onRenew()}
            >
              {renewing ? 'Renouvellement…' : 'Marquer renouvelée'}
            </button>
          </div>
        )}
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      {isEdit && (
        <div className="tabs" role="tablist">
          {(
            [
              ['info', 'Informations'],
              ['installations', 'Installations'],
              ['attachments', 'Pièces jointes'],
              ['history', 'Historique'],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`tabs__tab ${tab === key ? 'is-active' : ''}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {(!isEdit || tab === 'info') && (
        <form onSubmit={onSubmit}>
          <div className="card">
            <div className="card__body">
              <fieldset disabled={readOnly} className="fieldset-plain">
                <section className="form-section">
                  <div className="form-section__title">Produit</div>
                  <div className="field-row field-row--3">
                    <Field label="Nom" required>
                      <input
                        className="input"
                        value={state.name}
                        onChange={(e) => set('name', e.target.value)}
                        required
                        maxLength={128}
                      />
                    </Field>
                    <Field label="Éditeur" required>
                      <input
                        className="input"
                        value={state.publisher}
                        onChange={(e) => set('publisher', e.target.value)}
                        required
                        maxLength={128}
                      />
                    </Field>
                    <Field label="Version">
                      <input
                        className="input input--mono"
                        value={state.version}
                        onChange={(e) => set('version', e.target.value)}
                        maxLength={64}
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
                        onChange={(v) => set('teamId', v)}
                        options={teamOptions}
                        placeholder="Choisir une équipe…"
                        required
                      />
                    </Field>
                    <Field label="Catégorie" required>
                      <Combobox<SoftwareCategory>
                        value={state.category}
                        onChange={(v) => set('category', v)}
                        options={SOFTWARE_CATEGORY_OPTIONS}
                        placeholder="Choisir une catégorie…"
                        required
                      />
                    </Field>
                    <Field label="Type de licence" required>
                      <Combobox<LicenseType>
                        value={state.licenseType}
                        onChange={(v) => set('licenseType', v)}
                        options={LICENSE_TYPE_OPTIONS}
                        placeholder="Choisir un type…"
                        required
                      />
                    </Field>
                  </div>
                </section>

                <section className="form-section">
                  <div className="form-section__title">Licence</div>
                  <div className="field-row field-row--3">
                    <Field
                      label="Nombre de postes"
                      hint="Vide ou « illimité » pour une licence site"
                    >
                      <div className="recurrence-inputs">
                        <input
                          type="number"
                          min={1}
                          className="input"
                          value={state.unlimited ? '' : state.seatsInput}
                          onChange={(e) => set('seatsInput', e.target.value)}
                          disabled={state.unlimited || readOnly}
                          placeholder={state.unlimited ? 'Illimité' : 'ex. 25'}
                        />
                        <label className="checkbox">
                          <input
                            type="checkbox"
                            checked={state.unlimited}
                            onChange={(e) => set('unlimited', e.target.checked)}
                          />
                          Illimité
                        </label>
                      </div>
                    </Field>
                    <Field label="Date d’achat">
                      <DateInput
                        value={state.purchaseDate}
                        onChange={(e) => set('purchaseDate', e.target.value)}
                      />
                    </Field>
                    <Field
                      label="Échéance / renouvellement"
                      hint="Vide pour une licence perpétuelle sans support"
                    >
                      <DateInput
                        value={state.expiryDate}
                        onChange={(e) => set('expiryDate', e.target.value)}
                      />
                    </Field>
                  </div>
                  <div className="field-row field-row--3">
                    <Field
                      label="Récurrence de renouvellement"
                      hint="Durée du contrat, ex. tous les 1 an ou 3 ans"
                    >
                      <div className="recurrence-inputs">
                        <input
                          type="number"
                          min={1}
                          className="input input--mini"
                          value={state.renewalInterval}
                          placeholder="Tous les…"
                          onChange={(e) => set('renewalInterval', e.target.value)}
                        />
                        <Combobox<RecurrenceUnit>
                          value={state.renewalUnit}
                          onChange={(v) => set('renewalUnit', v)}
                          options={RECURRENCE_UNIT_OPTIONS}
                          placeholder="unité"
                        />
                      </div>
                    </Field>
                    <Field
                      label="Renouvellement"
                      hint="Coché : le fournisseur renouvelle seul à l’échéance"
                    >
                      <label className="checkbox" style={{ minHeight: 38 }}>
                        <input
                          type="checkbox"
                          checked={state.autoRenew}
                          onChange={(e) => set('autoRenew', e.target.checked)}
                        />
                        Renouvellement automatique
                      </label>
                    </Field>
                  </div>
                  <Field
                    label="Clé de licence"
                    hint="Visible par tous les lecteurs d’actifs logiciels"
                  >
                    <div className="recurrence-inputs">
                      <input
                        className="input input--mono"
                        type={showKey || !isEdit ? 'text' : 'password'}
                        value={state.licenseKey}
                        onChange={(e) => set('licenseKey', e.target.value)}
                        maxLength={512}
                        autoComplete="off"
                      />
                      {isEdit && state.licenseKey && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => setShowKey((v) => !v)}
                        >
                          {showKey ? 'Masquer' : 'Afficher'}
                        </button>
                      )}
                    </div>
                  </Field>
                </section>

                <section className="form-section">
                  <div className="form-section__title">Coût et achat</div>
                  <div className="field-row field-row--3">
                    <Field
                      label="Prix (CAD)"
                      hint="Par période de facturation. Les prix propres à un poste s’ajoutent dans l’onglet Attributions."
                    >
                      <input
                        className="input"
                        inputMode="decimal"
                        value={state.priceInput}
                        onChange={(e) => set('priceInput', e.target.value)}
                        placeholder="0,00"
                      />
                    </Field>
                    <Field label="Facturation">
                      <Combobox<BillingPeriod>
                        value={state.billingPeriod}
                        onChange={(v) => v && set('billingPeriod', v)}
                        options={BILLING_PERIOD_OPTIONS}
                        placeholder="Période…"
                      />
                    </Field>
                    <Field label="Fournisseur">
                      <input
                        className="input"
                        value={state.supplier}
                        onChange={(e) => set('supplier', e.target.value)}
                        maxLength={128}
                      />
                    </Field>
                  </div>
                  <div className="field-row">
                    <Field label="Numéro de facture Prextra">
                      <input
                        className="input"
                        value={state.prextraInvoice}
                        onChange={(e) => set('prextraInvoice', e.target.value)}
                        maxLength={64}
                      />
                    </Field>
                  </div>
                </section>

                <section className="form-section">
                  <div className="form-section__title">Propriétaire (facultatif)</div>
                  <div className="field-row field-row--3">
                    <Field label="Type de propriétaire">
                      <Combobox<OwnerType>
                        value={state.ownerType}
                        onChange={(v) => set('ownerType', v)}
                        options={OWNER_TYPE_OPTIONS}
                        placeholder="Aucun / entreprise"
                      />
                    </Field>
                    {state.ownerType === 'EMPLOYEE' && (
                      <Field label="Employé" required>
                        <input
                          className="input"
                          value={state.ownerEmployee}
                          onChange={(e) => set('ownerEmployee', e.target.value)}
                          required
                          maxLength={128}
                        />
                      </Field>
                    )}
                    {state.ownerType === 'SECTOR' && (
                      <Field label="Secteur" required>
                        <Combobox<Sector>
                          value={state.ownerSector}
                          onChange={(v) => set('ownerSector', v)}
                          options={SECTOR_OPTIONS}
                          placeholder="Choisir un secteur…"
                          required
                        />
                      </Field>
                    )}
                  </div>
                  <Field label="Notes">
                    <textarea
                      className="textarea"
                      rows={3}
                      value={state.notes}
                      onChange={(e) => set('notes', e.target.value)}
                      maxLength={4000}
                    />
                  </Field>
                </section>
              </fieldset>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => navigate('/software')}
                  disabled={saving}
                >
                  {readOnly ? 'Retour' : 'Annuler'}
                </button>
                {!readOnly && (
                  <div className="form-actions__right">
                    <button type="submit" className="btn btn--primary" disabled={saving}>
                      {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Créer le logiciel'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </form>
      )}

      {isEdit && tab === 'installations' && software && (
        <div className="card">
          <div className="card__body">
            <SoftwareInstallationsCard
              software={software}
              canManage={canManage}
              canReadAssets={canReadAssets}
              onChanged={() => {
                setHistoryTick((n) => n + 1);
                if (id) void load(id);
              }}
            />
          </div>
        </div>
      )}

      {isEdit && tab === 'attachments' && id && (
        <div className="card">
          <div className="card__body">
            <AssetAttachmentsCard
              basePath={attachmentsPath('software', id)}
              canManage={canManage}
              onHistoryShouldRefresh={() => setHistoryTick((n) => n + 1)}
            />
          </div>
        </div>
      )}

      {isEdit && tab === 'history' && id && (
        <div className="card">
          <div className="card__body">
            <SoftwareHistoryPanel softwareId={id} refreshKey={historyTick} />
          </div>
        </div>
      )}
    </>
  );
}
