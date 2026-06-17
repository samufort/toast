import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  createAsset,
  getAsset,
  updateAsset,
} from '../lib/api';
import {
  ASSET_TYPE_LABEL,
  CAMERA_USAGE_OPTIONS,
  OWNER_TYPE_OPTIONS,
  SECTOR_OPTIONS,
  TYPE_OPTIONS,
} from '../lib/labels';
import {
  type AssetPayload,
  type AssetType,
  type CameraUsage,
  type OwnerType,
  type PhysicalAsset,
  type Sector,
} from '../lib/types';
import { Field } from '../components/Field';
import { Combobox } from '../components/Combobox';
import { DateInput } from '../components/DateInput';
import { AssetHistoryPanel } from '../components/AssetHistoryPanel';

type FormState = {
  identifier: string;
  type: AssetType;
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
  monitorTouch: boolean;
  phoneFactory: boolean;
  cameraUsage: CameraUsage | '';
  securityDoor: string;
};

const emptyState: FormState = {
  identifier: '',
  type: 'COMPUTER',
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
  monitorTouch: false,
  phoneFactory: false,
  cameraUsage: '',
  securityDoor: '',
};

function fromAsset(a: PhysicalAsset): FormState {
  return {
    identifier: a.identifier,
    type: a.type,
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
    monitorTouch: a.monitorTouch ?? false,
    phoneFactory: a.phoneFactory ?? false,
    cameraUsage: a.cameraUsage ?? '',
    securityDoor: a.securityDoor != null ? String(a.securityDoor) : '',
  };
}

function toPayload(s: FormState): AssetPayload {
  const priceCents = Math.round(parseFloat(s.priceInput.replace(',', '.')) * 100);
  return {
    identifier: s.identifier.trim(),
    type: s.type,
    brand: s.brand.trim(),
    model: s.model.trim(),
    purchaseDate: s.purchaseDate,
    supplier: s.supplier.trim(),
    priceCents,
    ownerType: s.ownerType,
    ownerEmployee: s.ownerType === 'EMPLOYEE' ? s.ownerEmployee.trim() || null : null,
    ownerSector: s.ownerType === 'SECTOR' ? (s.ownerSector || null) : null,
    warrantyEndDate: s.warrantyEndDate || null,
    prextraInvoice: s.prextraInvoice.trim() || null,
    serialNumber: s.serialNumber.trim() || null,
    label: s.label.trim() || null,
    monitorTouch: s.type === 'MONITOR' ? s.monitorTouch : null,
    phoneFactory: s.type === 'PHONE' ? s.phoneFactory : null,
    cameraUsage: s.type === 'CAMERA' ? (s.cameraUsage || null) : null,
    securityDoor:
      s.type === 'SECURITY_MODULE' && s.securityDoor
        ? parseInt(s.securityDoor, 10)
        : null,
  };
}

export function AssetFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [state, setState] = useState<FormState>(emptyState);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assetCreatedAt, setAssetCreatedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    getAsset(id)
      .then((a) => {
        setState(fromAsset(a));
        setAssetCreatedAt(a.createdAt);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setState((s) => ({ ...s, [key]: value }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload = toPayload(state);
      if (id) {
        await updateAsset(id, payload);
      } else {
        await createAsset(payload);
      }
      navigate('/assets');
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

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>{isEdit ? 'Modifier l’actif' : 'Nouvel actif'}</h1>
          <p>
            {isEdit
              ? 'Modifier les informations de l’actif physique.'
              : 'Renseigner les champs obligatoires pour créer un actif.'}
          </p>
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      <form onSubmit={onSubmit}>
        <div className="card">
          <div className="card__body">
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
                  <Combobox<AssetType>
                    value={state.type}
                    onChange={(v) => v && set('type', v)}
                    options={TYPE_OPTIONS}
                    placeholder="Choisir un type…"
                    required
                  />
                </Field>
              </div>
              <div className="field-row">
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
                    onChange={(v) => v && set('ownerType', v)}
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
                      onChange={(e) => set('ownerEmployee', e.target.value)}
                      required
                    />
                  </Field>
                ) : (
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
            </section>

            {(state.type === 'MONITOR' ||
              state.type === 'PHONE' ||
              state.type === 'CAMERA' ||
              state.type === 'SECURITY_MODULE') && (
              <section className="form-section">
                <div className="form-section__title">
                  Spécifique au type — {ASSET_TYPE_LABEL[state.type]}
                </div>
                {state.type === 'MONITOR' && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={state.monitorTouch}
                      onChange={(e) => set('monitorTouch', e.target.checked)}
                    />
                    Tactile
                  </label>
                )}
                {state.type === 'PHONE' && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={state.phoneFactory}
                      onChange={(e) => set('phoneFactory', e.target.checked)}
                    />
                    Téléphone d’usine
                  </label>
                )}
                {state.type === 'CAMERA' && (
                  <Field label="Usage" required>
                    <Combobox<CameraUsage>
                      value={state.cameraUsage}
                      onChange={(v) => set('cameraUsage', v)}
                      options={CAMERA_USAGE_OPTIONS}
                      placeholder="Choisir un usage…"
                      required
                    />
                  </Field>
                )}
                {state.type === 'SECURITY_MODULE' && (
                  <Field label="Porte (numéro)" required>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className="input"
                      value={state.securityDoor}
                      onChange={(e) => set('securityDoor', e.target.value)}
                      required
                    />
                  </Field>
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
                <Field label="Label">
                  <input
                    className="input"
                    value={state.label}
                    onChange={(e) => set('label', e.target.value)}
                  />
                </Field>
              </div>
            </section>

            <div className="form-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => navigate('/assets')}
                disabled={saving}
              >
                Annuler
              </button>
              <div className="form-actions__right">
                <button type="submit" className="btn btn--primary" disabled={saving}>
                  {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Créer l’actif'}
                </button>
              </div>
            </div>

            {isEdit && id && assetCreatedAt && (
              <AssetHistoryPanel
                assetId={id}
                assetCreatedAt={assetCreatedAt}
              />
            )}
          </div>
        </div>
      </form>
    </>
  );
}
