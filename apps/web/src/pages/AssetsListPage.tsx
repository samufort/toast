import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  exportAssetsCsv,
  deactivateAsset,
  listAssets,
  reactivateAsset,
} from '../lib/api';
import {
  OWNER_TYPE_OPTIONS,
  SECTOR_LABEL,
  SECTOR_OPTIONS,
  formatDate,
  NO_TEAM,
  formatPrice,
  teamFilter,
  typeOptions,
} from '../lib/labels';
import {
  type ListFilters,
  type ListResult,
  type OwnerType,
  type Sector,
} from '../lib/types';
import { Badge } from '../components/Badge';
import { Combobox } from '../components/Combobox';
import { useAuth } from '../auth/AuthProvider';
import { useAssetTypes } from '../lib/asset-types-context';
import { useTeams } from '../lib/teams-context';
import { useToast } from '../lib/toast-context';
import { useDebouncedValue, usePageTitle } from '../lib/hooks';
import { useNavigate, useSearchParams } from 'react-router-dom';

const PAGE_SIZE = 25;

export function AssetsListPage() {
  const { hasPermission } = useAuth();
  const { types, byId: typeById } = useAssetTypes();
  const { byId: teamById, options: teamOptions } = useTeams();
  const canManage = hasPermission('PHYSICAL_ASSET_MANAGE');
  const toast = useToast();
  const navigate = useNavigate();
  usePageTitle('Actifs physiques');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput);
  const [params] = useSearchParams();
  // Deep links from the dashboard (/assets?typeId=… or ?ownerType=SECTOR&sector=…) pre-fill the filters.
  const [filters, setFilters] = useState<ListFilters>(() => ({
    page: 1,
    pageSize: PAGE_SIZE,
    active: true,
    typeId: params.get('typeId') ?? undefined,
    ownerType: (params.get('ownerType') as OwnerType | null) ?? undefined,
    sector: (params.get('sector') as Sector | null) ?? undefined,
  }));
  const [data, setData] = useState<ListResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const typeOpts = useMemo(() => typeOptions(types), [types]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await listAssets(filters));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // Search is applied once typing pauses (300 ms) to avoid a request per keystroke.
  useEffect(() => {
    setFilters((f) =>
      (f.search ?? '') === debouncedSearch ? f : { ...f, search: debouncedSearch || undefined, page: 1 },
    );
  }, [debouncedSearch]);

  const update = (patch: Partial<ListFilters>) =>
    setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const onDeactivate = async (id: string) => {
    setBusyId(id);
    try {
      await deactivateAsset(id);
      toast.success('Actif désactivé.');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const onReactivate = async (id: string) => {
    setBusyId(id);
    try {
      await reactivateAsset(id);
      toast.success('Actif réactivé.');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const [exporting, setExporting] = useState(false);
  const onExport = async () => {
    setExporting(true);
    setError(null);
    try {
      await exportAssetsCsv(filters);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (filters.pageSize ?? PAGE_SIZE)));
  const currentPage = filters.page ?? 1;

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Actifs physiques</h1>
          <p>Inventaire de l’équipement — {total} {total === 1 ? 'élément' : 'éléments'}</p>
        </div>
        <div className="page-header__actions">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={exporting || total === 0}
            onClick={() => void onExport()}
            title="Exporte les actifs correspondant aux filtres actuels (CSV pour Excel)"
          >
            {exporting ? 'Export…' : 'Exporter CSV'}
          </button>
          {canManage && (
            <Link to="/assets/new" className="btn btn--primary">
              + Nouvel actif
            </Link>
          )}
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      <div className="card">
        <div className="filters filters--tasks">
          <input
            className="input"
            placeholder="Rechercher par identifiant, marque, modèle, série…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Rechercher un actif"
          />
          <Combobox<string>
            value={filters.typeId ?? ''}
            onChange={(v) => update({ typeId: v || undefined })}
            options={typeOpts}
            placeholder="Tous les types"
          />
          <Combobox<string>
            value={filters.withoutTeam ? NO_TEAM : filters.teamId ?? ''}
            onChange={(v) => update(teamFilter(v))}
            options={[...teamOptions, { value: NO_TEAM, label: 'Sans équipe' }]}
            placeholder="Toutes les équipes"
          />
          <Combobox<OwnerType>
            value={filters.ownerType ?? ''}
            onChange={(v) =>
              update({
                ownerType: (v || undefined) as OwnerType | undefined,
                sector: undefined,
              })
            }
            options={OWNER_TYPE_OPTIONS}
            placeholder="Tous les types de propriétaire"
          />
          {filters.ownerType === 'SECTOR' ? (
            <Combobox<Sector>
              value={filters.sector ?? ''}
              onChange={(v) =>
                update({ sector: (v || undefined) as Sector | undefined })
              }
              options={SECTOR_OPTIONS}
              placeholder="Tous les secteurs"
            />
          ) : (
            <select
              className="select"
              value={
                filters.active === undefined ? 'all' : filters.active ? 'active' : 'inactive'
              }
              onChange={(e) => {
                const v = e.target.value;
                update({
                  active: v === 'all' ? undefined : v === 'active',
                });
              }}
            >
              <option value="active">Actifs seulement</option>
              <option value="inactive">Inactifs seulement</option>
              <option value="all">Tous</option>
            </select>
          )}
        </div>

        <div className="table-wrap">
          {loading && !data ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="empty">
              <h3>Aucun actif trouvé</h3>
              <p>Ajustez les filtres ou créez un nouvel actif.</p>
            </div>
          ) : (
            <table className="table table--clickable">
              <thead>
                <tr>
                  <th>Identifiant</th>
                  <th>Type</th>
                  <th>Équipe</th>
                  <th>Marque / Modèle</th>
                  <th>Propriétaire</th>
                  <th>Achat</th>
                  <th>Prix</th>
                  <th>Statut</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((a) => (
                  <tr
                    key={a.id}
                    className={a.active ? '' : 'is-inactive'}
                    onClick={() => navigate(`/assets/${a.id}/edit`)}
                    title={canManage ? 'Ouvrir la fiche' : 'Consulter la fiche'}
                  >
                    <td className="table__id">{a.identifier}</td>
                    <td>
                      <Badge tone="type">
                        {typeById.get(a.typeId)?.label ?? '—'}
                      </Badge>
                    </td>
                    <td>{teamById.get(a.teamId ?? '')?.name ?? '—'}</td>
                    <td>
                      {a.brand} <span style={{ color: 'var(--color-text-secondary)' }}>/ {a.model}</span>
                    </td>
                    <td>
                      {a.ownerType === 'EMPLOYEE'
                        ? a.ownerEmployee
                        : a.ownerSector ? SECTOR_LABEL[a.ownerSector] : '—'}
                    </td>
                    <td>{formatDate(a.purchaseDate)}</td>
                    <td>{formatPrice(a.priceCents)}</td>
                    <td>
                      {a.active ? (
                        <Badge tone="success">Actif</Badge>
                      ) : (
                        <Badge tone="neutral">Inactif</Badge>
                      )}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="table__actions">
                        <Link to={`/assets/${a.id}/edit`} className="btn btn--ghost btn--sm">
                          {canManage ? 'Modifier' : 'Consulter'}
                        </Link>
                        {canManage && (
                          a.active ? (
                            <button
                              type="button"
                              className="btn btn--danger btn--sm"
                              disabled={busyId === a.id}
                              onClick={() => onDeactivate(a.id)}
                            >
                              Désactiver
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn--success btn--sm"
                              disabled={busyId === a.id}
                              onClick={() => onReactivate(a.id)}
                            >
                              Réactiver
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {data && data.items.length > 0 && (
          <div className="pagination">
            <span>
              Page {currentPage} sur {totalPages}
            </span>
            <div className="pagination__controls">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={currentPage <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) - 1 }))}
              >
                Précédent
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={currentPage >= totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }))}
              >
                Suivant
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
