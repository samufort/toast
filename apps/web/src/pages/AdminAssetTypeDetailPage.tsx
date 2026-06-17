import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  createFieldDef,
  deleteAssetType,
  deleteFieldDef,
  listFieldDefs,
  updateAssetType,
  updateFieldDef,
} from '../lib/api';
import {
  ASSET_FIELD_KIND_LABEL,
  FIELD_KIND_OPTIONS,
} from '../lib/labels';
import {
  type AssetFieldKind,
  type AssetTypeFieldDef,
  type FieldDefOption,
} from '../lib/types';
import { Combobox } from '../components/Combobox';
import { Field } from '../components/Field';
import { useAssetTypes } from '../lib/asset-types-context';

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
    if (!confirm(`Supprimer le type « ${type.label} » ?`)) return;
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
    if (!confirm(`Supprimer le champ « ${def.label} » ? Les valeurs existantes seront orphelines.`)) {
      return;
    }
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
