import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  createFieldDef,
  createTaskTemplate,
  deleteAssetType,
  deleteFieldDef,
  deleteTaskTemplate,
  listFieldDefs,
  listTaskTemplates,
  updateAssetType,
  updateFieldDef,
  updateTaskTemplate,
} from '../lib/api';
import {
  ASSET_FIELD_KIND_LABEL,
  FIELD_KIND_OPTIONS,
  RECURRENCE_UNIT_OPTIONS,
} from '../lib/labels';
import {
  type AssetFieldKind,
  type AssetTypeFieldDef,
  type AssetTypeTaskTemplate,
  type FieldDefOption,
  type RecurrenceUnit,
} from '../lib/types';
import { Combobox } from '../components/Combobox';
import { Field } from '../components/Field';
import { ChecklistTextarea } from '../components/TaskChecklist';
import { checklistToText, parseChecklist } from '../lib/checklist';
import { useAssetTypes } from '../lib/asset-types-context';
import { useTeams } from '../lib/teams-context';
import { useConfirm } from '../lib/confirm-context';
import { usePageTitle } from '../lib/hooks';

function optionsToText(options: FieldDefOption[]): string {
  return options.map((o) => `${o.value} | ${o.label}`).join('\n');
}

function parseOptions(text: string): FieldDefOption[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const [value, ...rest] = line.split('|').map((s) => s.trim());
      return { value, label: rest.join(' | ') || value };
    });
}

export function AdminAssetTypeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { types, byId, status, refresh } = useAssetTypes();
  const type = id ? byId.get(id) : undefined;
  usePageTitle(type?.label ?? 'Type d’actif');
  const [error, setError] = useState<string | null>(null);

  if (status === 'loading' && types.length === 0) {
    return (
      <div className="empty">
        <span className="spinner" />
      </div>
    );
  }

  if (!type) {
    return (
      <>
        <div className="page-header">
          <div className="page-header__title">
            <h1>Type introuvable</h1>
            <p>Ce type d’actif n’existe pas ou a été supprimé.</p>
          </div>
        </div>
        <Link to="/admin/asset-types" className="btn btn--secondary">
          ← Retour à la liste
        </Link>
      </>
    );
  }

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>{type.label}</h1>
          <p>
            <Link to="/admin/asset-types">← Tous les types d’actifs</Link>
          </p>
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      <TypeSettingsCard
        type={type}
        onSaved={refresh}
        onDeleted={async () => {
          await refresh();
          navigate('/admin/asset-types');
        }}
        onError={setError}
      />

      <FieldDefsCard typeId={type.id} onError={setError} />

      <TaskTemplatesCard typeId={type.id} onError={setError} />
    </>
  );
}

// -------- Type settings card (rename / reorder / delete) --------

function TypeSettingsCard({
  type,
  onSaved,
  onDeleted,
  onError,
}: {
  type: { id: string; label: string; order: number };
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const confirm = useConfirm();
  const [label, setLabel] = useState(type.label);
  const [order, setOrder] = useState(String(type.order));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLabel(type.label);
    setOrder(String(type.order));
  }, [type]);

  const dirty = label !== type.label || order !== String(type.order);

  const onSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateAssetType(type.id, {
        label: label.trim(),
        order: Number(order) || 0,
      });
      await onSaved();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    const ok = await confirm({
      title: `Supprimer le type « ${type.label} » ?`,
      message: 'Refusé tant que des actifs utilisent ce type. Ses champs et modèles de tâches seront supprimés.',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteAssetType(type.id);
      await onDeleted();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={onSave}>
      <div className="card__header">
        <div className="card__title">Paramètres du type</div>
      </div>
      <div className="card__body">
        <div className="field-row">
          <Field label="Étiquette" required>
            <input
              className="input"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={64}
              required
            />
          </Field>
          <Field label="Ordre" hint="Position dans les listes (plus petit = plus haut).">
            <input
              type="number"
              min={0}
              className="input"
              value={order}
              onChange={(e) => setOrder(e.target.value)}
            />
          </Field>
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="btn btn--danger"
            disabled={busy}
            onClick={() => void onDelete()}
          >
            Supprimer ce type
          </button>
          <div className="form-actions__right">
            <button type="submit" className="btn btn--primary" disabled={busy || !dirty}>
              {busy ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

// -------- Field defs editor --------

function FieldDefsCard({
  typeId,
  onError,
}: {
  typeId: string;
  onError: (message: string) => void;
}) {
  const [defs, setDefs] = useState<AssetTypeFieldDef[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setDefs(await listFieldDefs(typeId));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [typeId, onError]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sorted = useMemo(
    () => [...defs].sort((a, b) => a.order - b.order || a.key.localeCompare(b.key)),
    [defs],
  );

  return (
    <div className="card asset-type-fields-card">
      <div className="card__header">
        <div className="card__title">Champs personnalisés</div>
      </div>

      <NewFieldForm
        assetTypeId={typeId}
        existingKeys={new Set(defs.map((d) => d.key))}
        onCreated={(def) => setDefs((list) => [...list, def])}
        onError={onError}
      />

      <div className="table-wrap">
        {loading ? (
          <div className="empty">
            <span className="spinner" />
          </div>
        ) : sorted.length === 0 ? (
          <div className="empty">
            <h3>Aucun champ personnalisé</h3>
            <p>Ajoutez un premier champ via le formulaire ci-dessus.</p>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Ordre</th>
                <th>Clé</th>
                <th>Étiquette</th>
                <th>Type</th>
                <th>Requis</th>
                <th>Options (SELECT)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((def) => (
                <DefRow
                  key={def.id}
                  def={def}
                  onSaved={(updated) =>
                    setDefs((list) => list.map((d) => (d.id === updated.id ? updated : d)))
                  }
                  onDeleted={(id) => setDefs((list) => list.filter((d) => d.id !== id))}
                  onError={onError}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function NewFieldForm({
  assetTypeId,
  existingKeys,
  onCreated,
  onError,
}: {
  assetTypeId: string;
  existingKeys: Set<string>;
  onCreated: (def: AssetTypeFieldDef) => void;
  onError: (message: string) => void;
}) {
  const [key, setKey] = useState('');
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<AssetFieldKind>('TEXT');
  const [required, setRequired] = useState(false);
  const [optionsText, setOptionsText] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setKey('');
    setLabel('');
    setKind('TEXT');
    setRequired(false);
    setOptionsText('');
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (existingKeys.has(key.trim())) {
      onError(`La clé « ${key.trim()} » existe déjà pour ce type.`);
      return;
    }
    setBusy(true);
    try {
      const def = await createFieldDef({
        assetTypeId,
        key: key.trim(),
        label: label.trim(),
        kind,
        required,
        options: kind === 'SELECT' ? parseOptions(optionsText) : undefined,
      });
      onCreated(def);
      reset();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card__body field-def-add" onSubmit={onSubmit}>
      <div className="form-section__title">Nouveau champ</div>
      <div className="field-row--3 field-row">
        <Field label="Clé" required hint="Identifiant interne (camelCase).">
          <input
            className="input input--mono"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="ex. ramGb"
            required
            maxLength={48}
          />
        </Field>
        <Field label="Étiquette (affichée)" required>
          <input
            className="input"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="ex. RAM (Go)"
            required
            maxLength={128}
          />
        </Field>
        <Field label="Type de champ" required>
          <Combobox<AssetFieldKind>
            value={kind}
            onChange={(v) => v && setKind(v)}
            options={FIELD_KIND_OPTIONS}
            placeholder="Choisir…"
            required
          />
        </Field>
      </div>
      <div className="field-row">
        <label className="check">
          <input
            type="checkbox"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
          />
          Champ requis
        </label>
        {kind === 'SELECT' && (
          <Field
            label="Options"
            required
            hint="Une option par ligne, format : value | étiquette"
          >
            <textarea
              className="textarea"
              rows={4}
              value={optionsText}
              onChange={(e) => setOptionsText(e.target.value)}
              placeholder={'SECURITY | Sécurité\nOPERATIONS | Opérations'}
              required
            />
          </Field>
        )}
      </div>
      <div className="form-actions">
        <div />
        <div className="form-actions__right">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Ajout…' : '+ Ajouter le champ'}
          </button>
        </div>
      </div>
    </form>
  );
}

function DefRow({
  def,
  onSaved,
  onDeleted,
  onError,
}: {
  def: AssetTypeFieldDef;
  onSaved: (def: AssetTypeFieldDef) => void;
  onDeleted: (id: string) => void;
  onError: (message: string) => void;
}) {
  const confirm = useConfirm();
  const [label, setLabel] = useState(def.label);
  const [required, setRequired] = useState(def.required);
  const [order, setOrder] = useState(String(def.order));
  const [optionsText, setOptionsText] = useState(optionsToText(def.options));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLabel(def.label);
    setRequired(def.required);
    setOrder(String(def.order));
    setOptionsText(optionsToText(def.options));
  }, [def]);

  const dirty =
    label !== def.label ||
    required !== def.required ||
    order !== String(def.order) ||
    (def.kind === 'SELECT' && optionsText !== optionsToText(def.options));

  const onSave = async () => {
    setBusy(true);
    try {
      const updated = await updateFieldDef(def.id, {
        label,
        required,
        order: Number(order) || 0,
        options: def.kind === 'SELECT' ? parseOptions(optionsText) : undefined,
      });
      onSaved(updated);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    const ok = await confirm({
      title: `Supprimer le champ « ${def.label} » ?`,
      message: 'Les valeurs déjà saisies sur les actifs deviendront orphelines et disparaîtront des formulaires.',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteFieldDef(def.id);
      onDeleted(def.id);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr>
      <td>
        <input
          type="number"
          className="input input--mini"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
          min={0}
        />
      </td>
      <td className="table__id">{def.key}</td>
      <td>
        <input
          className="input"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </td>
      <td>{ASSET_FIELD_KIND_LABEL[def.kind]}</td>
      <td>
        <label className="check">
          <input
            type="checkbox"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
          />
        </label>
      </td>
      <td>
        {def.kind === 'SELECT' ? (
          <textarea
            className="textarea textarea--inline"
            rows={Math.max(2, def.options.length)}
            value={optionsText}
            onChange={(e) => setOptionsText(e.target.value)}
          />
        ) : (
          <span className="muted">—</span>
        )}
      </td>
      <td>
        <div className="table__actions">
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={busy || !dirty}
            onClick={() => void onSave()}
          >
            Enregistrer
          </button>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            disabled={busy}
            onClick={() => void onDelete()}
          >
            Supprimer
          </button>
        </div>
      </td>
    </tr>
  );
}

// -------- Task templates editor --------

function TaskTemplatesCard({
  typeId,
  onError,
}: {
  typeId: string;
  onError: (message: string) => void;
}) {
  const [templates, setTemplates] = useState<AssetTypeTaskTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setTemplates(await listTaskTemplates(typeId));
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [typeId, onError]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const sorted = useMemo(
    () => [...templates].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)),
    [templates],
  );

  return (
    <div className="card asset-type-fields-card">
      <div className="card__header">
        <div className="card__title">Modèles de tâches</div>
      </div>

      <NewTemplateForm
        typeId={typeId}
        existingNames={new Set(templates.map((t) => t.name.toLowerCase()))}
        onCreated={(tpl) => setTemplates((list) => [...list, tpl])}
        onError={onError}
      />

      <div className="table-wrap">
        {loading ? (
          <div className="empty">
            <span className="spinner" />
          </div>
        ) : sorted.length === 0 ? (
          <div className="empty">
            <h3>Aucun modèle de tâche</h3>
            <p>
              Ajoutez un modèle de tâche que les gestionnaires d’actifs pourront
              activer sur leurs actifs de ce type.
            </p>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Ordre</th>
                <th>Nom</th>
                <th>Équipe</th>
                <th>Récurrence</th>
                <th>Description</th>
                <th>Actions à cocher</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((tpl) => (
                <TemplateRow
                  key={tpl.id}
                  template={tpl}
                  onSaved={(updated) =>
                    setTemplates((list) =>
                      list.map((t) => (t.id === updated.id ? updated : t)),
                    )
                  }
                  onDeleted={(id) =>
                    setTemplates((list) => list.filter((t) => t.id !== id))
                  }
                  onError={onError}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function NewTemplateForm({
  typeId,
  existingNames,
  onCreated,
  onError,
}: {
  typeId: string;
  existingNames: Set<string>;
  onCreated: (tpl: AssetTypeTaskTemplate) => void;
  onError: (message: string) => void;
}) {
  const { teams } = useTeams();
  const teamOptions = useMemo(
    () => teams.map((t) => ({ value: t.id, label: t.name })),
    [teams],
  );

  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState<string>('');
  const [interval, setInterval] = useState<string>('');
  const [unit, setUnit] = useState<RecurrenceUnit | ''>('');
  const [description, setDescription] = useState('');
  const [checklist, setChecklist] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setName('');
    setTeamId('');
    setInterval('');
    setUnit('');
    setDescription('');
    setChecklist('');
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (existingNames.has(name.trim().toLowerCase())) {
      onError(`Un modèle nommé « ${name.trim()} » existe déjà pour ce type.`);
      return;
    }
    const intervalNum = interval ? Number(interval) : null;
    if ((intervalNum && !unit) || (!intervalNum && unit)) {
      onError('Indiquez à la fois l’intervalle et l’unité, ou laissez les deux vides.');
      return;
    }
    setBusy(true);
    try {
      const tpl = await createTaskTemplate(typeId, {
        name: name.trim(),
        teamId: teamId || null,
        recurrenceInterval: intervalNum,
        recurrenceUnit: unit || null,
        description: description.trim() || null,
        checklist: parseChecklist(checklist),
      });
      onCreated(tpl);
      reset();
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card__body field-def-add" onSubmit={onSubmit}>
      <div className="form-section__title">Nouveau modèle</div>
      <div className="field-row--3 field-row">
        <Field label="Nom" required>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex. Vérifier l’état de la batterie"
            required
            maxLength={128}
          />
        </Field>
        <Field label="Équipe">
          <Combobox<string>
            value={teamId}
            onChange={(v) => setTeamId(v)}
            options={teamOptions}
            placeholder="Choisir une équipe…"
            emptyText="Aucune équipe — créez-en une via Équipes"
          />
        </Field>
        <Field label="Récurrence" hint="Laisser vide pour une tâche ponctuelle.">
          <div className="recurrence-inputs">
            <input
              type="number"
              min={1}
              className="input input--mini"
              value={interval}
              placeholder="Tous les…"
              onChange={(e) => setInterval(e.target.value)}
            />
            <Combobox<RecurrenceUnit>
              value={unit}
              onChange={(v) => setUnit(v)}
              options={RECURRENCE_UNIT_OPTIONS}
              placeholder="unité"
            />
          </div>
        </Field>
      </div>
      <div className="field-row">
        <Field label="Description">
          <textarea
            className="textarea"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
          />
        </Field>
        <Field
          label="Actions à cocher"
          hint="Une action par ligne. Toutes doivent être cochées pour marquer la tâche effectuée."
        >
          <ChecklistTextarea value={checklist} onChange={setChecklist} />
        </Field>
      </div>
      <div className="form-actions">
        <div />
        <div className="form-actions__right">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Ajout…' : '+ Ajouter le modèle'}
          </button>
        </div>
      </div>
    </form>
  );
}

function TemplateRow({
  template,
  onSaved,
  onDeleted,
  onError,
}: {
  template: AssetTypeTaskTemplate;
  onSaved: (tpl: AssetTypeTaskTemplate) => void;
  onDeleted: (id: string) => void;
  onError: (message: string) => void;
}) {
  const { teams } = useTeams();
  const teamOptions = useMemo(
    () => teams.map((t) => ({ value: t.id, label: t.name })),
    [teams],
  );

  const confirm = useConfirm();
  const [order, setOrder] = useState(String(template.order));
  const [name, setName] = useState(template.name);
  const [teamId, setTeamId] = useState<string>(template.teamId ?? '');
  const [interval, setInterval] = useState<string>(
    template.recurrenceInterval != null ? String(template.recurrenceInterval) : '',
  );
  const [unit, setUnit] = useState<RecurrenceUnit | ''>(template.recurrenceUnit ?? '');
  const [description, setDescription] = useState(template.description ?? '');
  const [checklist, setChecklist] = useState(checklistToText(template.checklist));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setOrder(String(template.order));
    setName(template.name);
    setTeamId(template.teamId ?? '');
    setInterval(
      template.recurrenceInterval != null ? String(template.recurrenceInterval) : '',
    );
    setUnit(template.recurrenceUnit ?? '');
    setDescription(template.description ?? '');
    setChecklist(checklistToText(template.checklist));
  }, [template]);

  const dirty =
    order !== String(template.order) ||
    name !== template.name ||
    teamId !== (template.teamId ?? '') ||
    interval !==
      (template.recurrenceInterval != null ? String(template.recurrenceInterval) : '') ||
    unit !== (template.recurrenceUnit ?? '') ||
    description !== (template.description ?? '') ||
    checklist !== checklistToText(template.checklist);

  const onSave = async () => {
    const intervalNum = interval ? Number(interval) : null;
    if ((intervalNum && !unit) || (!intervalNum && unit)) {
      onError('Indiquez à la fois l’intervalle et l’unité, ou laissez les deux vides.');
      return;
    }
    setBusy(true);
    try {
      const updated = await updateTaskTemplate(template.id, {
        order: Number(order) || 0,
        name: name.trim(),
        teamId: teamId || null,
        recurrenceInterval: intervalNum,
        recurrenceUnit: unit || null,
        description: description.trim() || null,
        checklist: parseChecklist(checklist),
      });
      onSaved(updated);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    const ok = await confirm({
      title: `Supprimer le modèle « ${template.name} » ?`,
      message: 'Les tâches déjà activées à partir de ce modèle sont conservées.',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await deleteTaskTemplate(template.id);
      onDeleted(template.id);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <tr>
      <td>
        <input
          type="number"
          className="input input--mini"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
          min={0}
        />
      </td>
      <td>
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </td>
      <td>
        <Combobox<string>
          value={teamId}
          onChange={(v) => setTeamId(v)}
          options={teamOptions}
          placeholder="—"
        />
      </td>
      <td>
        <div className="recurrence-inputs">
          <input
            type="number"
            min={1}
            className="input input--mini"
            value={interval}
            onChange={(e) => setInterval(e.target.value)}
          />
          <Combobox<RecurrenceUnit>
            value={unit}
            onChange={(v) => setUnit(v)}
            options={RECURRENCE_UNIT_OPTIONS}
            placeholder="unité"
          />
        </div>
      </td>
      <td>
        <textarea
          className="textarea textarea--inline"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </td>
      <td>
        <ChecklistTextarea
          inline
          value={checklist}
          onChange={setChecklist}
          aria-label={`Actions à cocher de « ${template.name} »`}
        />
      </td>
      <td>
        <div className="table__actions">
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={busy || !dirty}
            onClick={() => void onSave()}
          >
            Enregistrer
          </button>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            disabled={busy}
            onClick={() => void onDelete()}
          >
            Supprimer
          </button>
        </div>
      </td>
    </tr>
  );
}
