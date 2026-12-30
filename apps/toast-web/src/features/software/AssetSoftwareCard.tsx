import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import type { DeviceSoftware } from '@abritek/toast-shared';

import { listSoftwareForAsset } from '@/shared/api/api';
import { formatDate, LICENSE_TYPE_LABEL, SOFTWARE_CATEGORY_LABEL } from '@/shared/labels';

import { ExpiryBadge } from './ExpiryBadge';

/** Read-only list of the software registered on one device. Managed from the software side. */
export function AssetSoftwareCard({ assetId }: { assetId: string }) {
  const [items, setItems] = useState<DeviceSoftware[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setItems(null);
    listSoftwareForAsset(assetId)
      .then(setItems)
      .catch((e) => setError((e as Error).message));
  }, [assetId]);

  return (
    <section className="form-section">
      <div className="form-section__title">Logiciels installés</div>
      {error && <div className="banner banner--error">{error}</div>}
      {!items && !error && (
        <div className="empty">
          <span className="spinner" />
        </div>
      )}
      {items && items.length === 0 && (
        <p className="muted">
          Aucun logiciel attribué à cet appareil. Les attributions se gèrent depuis la fiche du
          logiciel.
        </p>
      )}
      {items && items.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Logiciel</th>
                <th>Attribué à</th>
                <th>Licence</th>
                <th>Échéance</th>
                <th>Attribué le</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className={i.softwareAsset.active ? '' : 'is-inactive'}>
                  <td>
                    <Link to={`/software/${i.softwareAsset.id}/edit`}>
                      <strong>{i.softwareAsset.name}</strong>
                    </Link>
                    <div className="muted table__sub">
                      {i.softwareAsset.publisher}
                      {i.softwareAsset.version && ` · ${i.softwareAsset.version}`}
                    </div>
                  </td>
                  <td>{i.assigneeName ?? <span className="muted">Appareil</span>}</td>
                  <td>
                    {LICENSE_TYPE_LABEL[i.softwareAsset.licenseType]}
                    <div className="muted table__sub">
                      {SOFTWARE_CATEGORY_LABEL[i.softwareAsset.category]}
                    </div>
                  </td>
                  <td>
                    <ExpiryBadge expiryDate={i.softwareAsset.expiryDate} />
                  </td>
                  <td>{i.installedAt ? formatDate(i.installedAt) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
