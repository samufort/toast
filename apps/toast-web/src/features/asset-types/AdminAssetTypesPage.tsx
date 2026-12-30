import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { createAssetType } from '@/shared/api/api';
import { Field } from '@/shared/ui/Field';
import { useAssetTypes } from './asset-types-context';
import { usePageTitle } from '@/shared/hooks';

export function AdminAssetTypesPage() {
  const { types, status, error: typesError, refresh } = useAssetTypes();
  usePageTitle('Types d’actifs');
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Types d’actifs</h1>
          <p>
            Créer et organiser les types d’actifs physiques. Cliquez sur un type pour
            modifier ses paramètres et ses champs personnalisés.
          </p>
        </div>
      </div>

      {(error || typesError) && (
        <div className="banner banner--error">{error ?? typesError}</div>
      )}

      <div className="card">
        <NewTypeForm
          existingLabels={new Set(types.map((t) => t.label.toLowerCase()))}
          onCreated={async (newId) => {
            await refresh();
            navigate(`/admin/asset-types/${newId}`);
          }}
          onError={setError}
        />

        <div className="table-wrap">
          {status === 'loading' && types.length === 0 ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : types.length === 0 ? (
            <div className="empty">
              <h3>Aucun type d’actif</h3>
              <p>Créez un premier type via le formulaire ci-dessus.</p>
            </div>
          ) : (
            <table className="table table--clickable">
              <thead>
                <tr>
                  <th>Ordre</th>
                  <th>Étiquette</th>
                </tr>
              </thead>
              <tbody>
                {types.map((type) => (
                  <tr
                    key={type.id}
                    onClick={() => navigate(`/admin/asset-types/${type.id}`)}
                  >
                    <td>{type.order}</td>
                    <td>{type.label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}

function NewTypeForm({
  existingLabels,
  onCreated,
  onError,
}: {
  existingLabels: Set<string>;
  onCreated: (id: string) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [label, setLabel] = useState('');
  const [order, setOrder] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = label.trim();
    if (existingLabels.has(trimmed.toLowerCase())) {
      onError(`Un type avec l’étiquette « ${trimmed} » existe déjà.`);
      return;
    }
    setBusy(true);
    try {
      const created = await createAssetType({
        label: trimmed,
        order: order ? Number(order) : undefined,
      });
      setLabel('');
      setOrder('');
      await onCreated(created.id);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card__body asset-type-add" onSubmit={onSubmit}>
      <div className="form-section__title">Nouveau type</div>
      <div className="field-row">
        <Field label="Étiquette" required hint="Affichée dans les listes déroulantes et tableaux.">
          <input
            className="input"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="ex. Ordinateur portable"
            required
            maxLength={64}
          />
        </Field>
        <Field label="Ordre" hint="Position dans les listes (plus petit = plus haut).">
          <input
            type="number"
            min={0}
            className="input"
            value={order}
            onChange={(e) => setOrder(e.target.value)}
            placeholder="0"
          />
        </Field>
      </div>
      <div className="form-actions">
        <div />
        <div className="form-actions__right">
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Ajout…' : '+ Ajouter le type'}
          </button>
        </div>
      </div>
    </form>
  );
}
