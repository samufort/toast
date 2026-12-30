import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import type {
  InstallationUpdatePayload,
  PhysicalAsset,
  SoftwareAsset,
  SoftwareInstallation,
} from '@abritek/toast-shared';

import { useAssetTypes } from '@/features/asset-types';
import {
  addInstallation,
  listAssets,
  listInstallations,
  removeInstallation,
  updateInstallation,
} from '@/shared/api/api';
import { formatDate, formatPrice, formatSeats } from '@/shared/labels';
import { Badge } from '@/shared/ui/Badge';
import { Combobox } from '@/shared/ui/Combobox';
import { useConfirm } from '@/shared/ui/confirm-context';
import { DateInput } from '@/shared/ui/DateInput';
import { Field } from '@/shared/ui/Field';
import { useToast } from '@/shared/ui/toast-context';

function seatLabel(i: SoftwareInstallation): string {
  if (i.assigneeName && i.physicalAsset) return `${i.assigneeName} (${i.physicalAsset.identifier})`;
  return i.assigneeName ?? i.physicalAsset?.identifier ?? '—';
}

function parsePrice(input: string): number | null {
  const t = input.trim();
  if (!t) return null;
  const n = Math.round(parseFloat(t.replace(',', '.')) * 100);
  return Number.isFinite(n) ? n : null;
}

type Props = {
  software: SoftwareAsset;
  canManage: boolean;
  canReadAssets: boolean;
  onChanged?: () => void;
};

/**
 * Seat attributions: a person (free text, like PhysicalAsset.ownerEmployee),
 * an optional device for machine-bound licences, or a device alone. Each seat
 * may carry its own purchase date, price and key when the licence was bought
 * seat by seat over time (the price adds to the licence price). The device
 * picker loads the active inventory once (up to 200 devices).
 */
export function SoftwareInstallationsCard({
  software,
  canManage,
  canReadAssets,
  onChanged,
}: Props) {
  const { byId: typeById } = useAssetTypes();
  const toast = useToast();
  const confirm = useConfirm();
  const [items, setItems] = useState<SoftwareInstallation[] | null>(null);
  const [devices, setDevices] = useState<PhysicalAsset[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showKeys, setShowKeys] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // new-seat form
  const [assigneeName, setAssigneeName] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [installedAt, setInstalledAt] = useState('');
  const [notes, setNotes] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [purchaseDate, setPurchaseDate] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [licenseKey, setLicenseKey] = useState('');

  const refresh = useCallback(async () => {
    setError(null);
    try {
      setItems(await listInstallations(software.id));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [software.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!canManage) return;
    listAssets({ active: true, page: 1, pageSize: 200 })
      .then((r) => setDevices(r.items))
      .catch(() => setDevices([]));
  }, [canManage]);

  const installedIds = useMemo(
    () => new Set((items ?? []).map((i) => i.physicalAssetId).filter(Boolean) as string[]),
    [items],
  );
  const deviceOptions = useMemo(
    () =>
      devices
        .filter((d) => !installedIds.has(d.id))
        .map((d) => ({
          value: d.id,
          label:
            `${d.identifier} — ${typeById.get(d.typeId)?.label ?? ''} ${d.brand} ${d.model}`.trim(),
        })),
    [devices, installedIds, typeById],
  );

  const used = items?.length ?? software._count.installations;
  const seats = formatSeats(used, software.seats);
  const full = software.seats !== null && used >= software.seats;
  const canAdd = Boolean(assigneeName.trim() || deviceId);
  const anyDetails = (items ?? []).some(
    (i) => i.purchaseDate || i.priceCents !== null || i.licenseKey,
  );
  const seatTotal = (items ?? []).reduce((sum, i) => sum + (i.priceCents ?? 0), 0);

  const onAdd = async () => {
    if (!canAdd) return;
    setBusy(true);
    setError(null);
    try {
      const row = await addInstallation(software.id, {
        assigneeName: assigneeName.trim() || null,
        physicalAssetId: deviceId || null,
        installedAt: installedAt || null,
        purchaseDate: purchaseDate || null,
        priceCents: parsePrice(priceInput),
        licenseKey: licenseKey.trim() || null,
        notes: notes.trim() || null,
      });
      setItems((cur) => [...(cur ?? []), row]);
      toast.success(`Poste attribué à ${seatLabel(row)}.`);
      setAssigneeName('');
      setDeviceId('');
      setInstalledAt('');
      setNotes('');
      setPurchaseDate('');
      setPriceInput('');
      setLicenseKey('');
      onChanged?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onSaveEdit = async (inst: SoftwareInstallation, payload: InstallationUpdatePayload) => {
    setBusy(true);
    setError(null);
    try {
      const row = await updateInstallation(software.id, inst.id, payload);
      setItems((cur) => (cur ?? []).map((i) => (i.id === row.id ? row : i)));
      setEditingId(null);
      toast.success('Attribution mise à jour.');
      onChanged?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async (inst: SoftwareInstallation) => {
    const ok = await confirm({
      title: `Retirer le poste de ${seatLabel(inst)} ?`,
      message: 'Le poste redevient disponible. L’historique conserve la trace.',
      confirmLabel: 'Retirer',
    });
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      await removeInstallation(software.id, inst.id);
      setItems((cur) => (cur ?? []).filter((i) => i.id !== inst.id));
      toast.success('Attribution retirée.');
      onChanged?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="form-section">
      <div className="form-section__title">
        Attributions — {seats.text} {software.seats === null ? '' : 'postes'}
        {seats.over && <Badge tone="danger">Dépassement</Badge>}
        {seatTotal > 0 && (
          <span className="muted"> · {formatPrice(seatTotal)} de prix propres aux postes</span>
        )}
      </div>
      {error && <div className="banner banner--error">{error}</div>}

      {canManage && (
        <div className="install-form">
          <div className="field-row field-row--3">
            <Field
              label="Personne"
              hint={
                full
                  ? 'Toutes les licences sont utilisées'
                  : 'Nom de l’employé (logiciels infonuagiques)'
              }
            >
              <input
                className="input"
                value={assigneeName}
                onChange={(e) => setAssigneeName(e.target.value)}
                placeholder="ex. Marie-Ève Tremblay"
                maxLength={128}
                disabled={full || busy}
              />
            </Field>
            <Field label="Appareil (facultatif)" hint="Pour une licence liée à une machine">
              <Combobox<string>
                value={deviceId}
                onChange={(v) => setDeviceId(v)}
                options={deviceOptions}
                placeholder={full ? 'Aucun poste disponible' : 'Choisir un actif physique…'}
                emptyText="Aucun actif disponible"
                disabled={full || busy}
              />
            </Field>
            <Field label="Date d’attribution">
              <DateInput
                value={installedAt}
                onChange={(e) => setInstalledAt(e.target.value)}
                disabled={full}
              />
            </Field>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm task-history-toggle"
            onClick={() => setDetailsOpen((v) => !v)}
          >
            {detailsOpen ? '▾ ' : '▸ '}Détails propres à ce poste (date d’achat, prix, clé)
          </button>
          {detailsOpen && (
            <div className="field-row field-row--3">
              <Field label="Date d’achat du poste" hint="Si différente de celle de la licence">
                <DateInput
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  disabled={full}
                />
              </Field>
              <Field label="Prix du poste (CAD)" hint="S’ajoute au prix de la licence, par période">
                <input
                  className="input"
                  inputMode="decimal"
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="0,00"
                  disabled={full}
                />
              </Field>
              <Field label="Clé propre au poste">
                <input
                  className="input input--mono"
                  value={licenseKey}
                  onChange={(e) => setLicenseKey(e.target.value)}
                  maxLength={512}
                  autoComplete="off"
                  disabled={full}
                />
              </Field>
            </div>
          )}
          <Field label="Notes">
            <input
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              disabled={full}
            />
          </Field>
          <div className="form-actions">
            <div className="form-actions__right">
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={busy || !canAdd || full}
                onClick={() => void onAdd()}
              >
                Attribuer un poste
              </button>
            </div>
          </div>
        </div>
      )}

      {!items && !error && (
        <div className="empty">
          <span className="spinner" />
        </div>
      )}
      {items && items.length === 0 && <p className="muted">Aucun poste attribué.</p>}
      {items && items.length > 0 && (
        <>
          {anyDetails && (
            <div className="form-actions" style={{ marginTop: 0 }}>
              <span className="muted">
                Certains postes ont leur propre date d’achat, prix ou clé.
              </span>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setShowKeys((v) => !v)}
              >
                {showKeys ? 'Masquer les clés' : 'Afficher les clés'}
              </button>
            </div>
          )}
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Personne</th>
                  <th>Appareil</th>
                  <th>Attribué le</th>
                  {anyDetails && <th>Achat</th>}
                  {anyDetails && <th>Prix</th>}
                  {anyDetails && <th>Clé</th>}
                  <th>Notes</th>
                  {canManage && <th />}
                </tr>
              </thead>
              <tbody>
                {items.map((i) =>
                  editingId === i.id ? (
                    <SeatEditRow
                      key={i.id}
                      inst={i}
                      busy={busy}
                      colSpan={(anyDetails ? 7 : 4) + (canManage ? 1 : 0)}
                      onCancel={() => setEditingId(null)}
                      onSave={(payload) => void onSaveEdit(i, payload)}
                    />
                  ) : (
                    <tr
                      key={i.id}
                      className={i.physicalAsset && !i.physicalAsset.active ? 'is-inactive' : ''}
                    >
                      <td>
                        {i.assigneeName ? (
                          <strong>{i.assigneeName}</strong>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>
                        {i.physicalAsset ? (
                          <>
                            {canReadAssets ? (
                              <Link to={`/assets/${i.physicalAsset.id}/edit`} className="table__id">
                                {i.physicalAsset.identifier}
                              </Link>
                            ) : (
                              <span className="table__id">{i.physicalAsset.identifier}</span>
                            )}
                            <div className="muted table__sub">
                              {typeById.get(i.physicalAsset.typeId)?.label ?? ''}{' '}
                              {i.physicalAsset.brand} {i.physicalAsset.model}
                              {!i.physicalAsset.active && ' · inactif'}
                            </div>
                          </>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                      <td>{i.installedAt ? formatDate(i.installedAt) : '—'}</td>
                      {anyDetails && (
                        <td>
                          {i.purchaseDate ? (
                            formatDate(i.purchaseDate)
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                      )}
                      {anyDetails && (
                        <td>
                          {i.priceCents !== null ? (
                            formatPrice(i.priceCents)
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                      )}
                      {anyDetails && (
                        <td className="input--mono">
                          {i.licenseKey ? (
                            showKeys ? (
                              i.licenseKey
                            ) : (
                              '••••••••'
                            )
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                      )}
                      <td>{i.notes ?? '—'}</td>
                      {canManage && (
                        <td>
                          <div className="table__actions">
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              disabled={busy}
                              onClick={() => setEditingId(i.id)}
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              className="btn btn--danger btn--sm"
                              disabled={busy}
                              onClick={() => void onRemove(i)}
                            >
                              Retirer
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

/** Inline editor for one seat's details (person name, dates, price, key, notes). */
function SeatEditRow({
  inst,
  busy,
  colSpan,
  onCancel,
  onSave,
}: {
  inst: SoftwareInstallation;
  busy: boolean;
  colSpan: number;
  onCancel: () => void;
  onSave: (payload: InstallationUpdatePayload) => void;
}) {
  const [assigneeName, setAssigneeName] = useState(inst.assigneeName ?? '');
  const [installedAt, setInstalledAt] = useState(
    inst.installedAt ? inst.installedAt.slice(0, 10) : '',
  );
  const [purchaseDate, setPurchaseDate] = useState(
    inst.purchaseDate ? inst.purchaseDate.slice(0, 10) : '',
  );
  const [priceInput, setPriceInput] = useState(
    inst.priceCents !== null ? (inst.priceCents / 100).toFixed(2) : '',
  );
  const [licenseKey, setLicenseKey] = useState(inst.licenseKey ?? '');
  const [notes, setNotes] = useState(inst.notes ?? '');

  return (
    <tr className="seat-edit">
      <td colSpan={colSpan}>
        <div className="install-form">
          <div className="form-section__title">Modifier le poste — {seatLabel(inst)}</div>
          <div className="field-row field-row--3">
            <Field
              label="Personne"
              hint={inst.physicalAsset ? 'Facultatif pour un poste lié à un appareil' : 'Requis'}
            >
              <input
                className="input"
                value={assigneeName}
                onChange={(e) => setAssigneeName(e.target.value)}
                maxLength={128}
              />
            </Field>
            <Field label="Date d’attribution">
              <DateInput value={installedAt} onChange={(e) => setInstalledAt(e.target.value)} />
            </Field>
            <Field label="Date d’achat du poste">
              <DateInput value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
            </Field>
          </div>
          <div className="field-row field-row--3">
            <Field label="Prix du poste (CAD)" hint="S’ajoute au prix de la licence">
              <input
                className="input"
                inputMode="decimal"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="0,00"
              />
            </Field>
            <Field label="Clé propre au poste">
              <input
                className="input input--mono"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                maxLength={512}
                autoComplete="off"
              />
            </Field>
            <Field label="Notes">
              <input
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={1000}
              />
            </Field>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onCancel}
              disabled={busy}
            >
              Annuler
            </button>
            <div className="form-actions__right">
              <button
                type="button"
                className="btn btn--primary btn--sm"
                disabled={busy || (!assigneeName.trim() && !inst.physicalAsset)}
                onClick={() =>
                  onSave({
                    assigneeName: assigneeName.trim() || null,
                    installedAt: installedAt || null,
                    purchaseDate: purchaseDate || null,
                    priceCents: parsePrice(priceInput),
                    licenseKey: licenseKey.trim() || null,
                    notes: notes.trim() || null,
                  })
                }
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}
