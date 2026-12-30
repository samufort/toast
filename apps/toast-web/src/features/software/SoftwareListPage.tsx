import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';

import type {
  LicenseType,
  SoftwareCategory,
  SoftwareListFilters,
  SoftwareListResult,
} from '@abritek/toast-shared';

import { useAuth } from '@/features/auth';
import { useTeams } from '@/features/teams';
import {
  deactivateSoftware,
  exportSoftwareCsv,
  listSoftware,
  reactivateSoftware,
} from '@/shared/api/api';
import { useDebouncedValue, usePageTitle } from '@/shared/hooks';
import {
  BILLING_PERIOD_LABEL,
  formatLicenceTerm,
  formatPrice,
  formatSeats,
  LICENSE_TYPE_LABEL,
  LICENSE_TYPE_OPTIONS,
  NO_TEAM,
  SOFTWARE_CATEGORY_LABEL,
  SOFTWARE_CATEGORY_OPTIONS,
  teamFilter,
} from '@/shared/labels';
import { Badge } from '@/shared/ui/Badge';
import { Combobox } from '@/shared/ui/Combobox';
import { useToast } from '@/shared/ui/toast-context';

import { ExpiryBadge } from './ExpiryBadge';

const PAGE_SIZE = 25;
type ExpiryPreset = 'all' | 'expired' | '30' | '90';

export function SoftwareListPage() {
  const { hasPermission } = useAuth();
  const { byId: teamById, options: teamOptions } = useTeams();
  const canManage = hasPermission('SOFTWARE_ASSET_MANAGE');
  const toast = useToast();
  const navigate = useNavigate();
  usePageTitle('Actifs logiciels');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput);
  const [params] = useSearchParams();
  const initialPreset = (params.get('expiry') as ExpiryPreset | null) ?? 'all';
  const [filters, setFilters] = useState<SoftwareListFilters>(() => ({
    page: 1,
    pageSize: PAGE_SIZE,
    active: true,
    category: (params.get('category') as SoftwareCategory | null) ?? undefined,
    expired: initialPreset === 'expired' ? true : undefined,
    expiringWithinDays: initialPreset === '30' ? 30 : initialPreset === '90' ? 90 : undefined,
  }));
  const [preset, setPreset] = useState<ExpiryPreset>(initialPreset);
  const [data, setData] = useState<SoftwareListResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await listSoftware(filters));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    setFilters((f) =>
      (f.search ?? '') === debouncedSearch
        ? f
        : { ...f, search: debouncedSearch || undefined, page: 1 },
    );
  }, [debouncedSearch]);

  const update = (patch: Partial<SoftwareListFilters>) =>
    setFilters((f) => ({ ...f, ...patch, page: 1 }));

  const onPreset = (p: ExpiryPreset) => {
    setPreset(p);
    update({
      expired: p === 'expired' ? true : undefined,
      expiringWithinDays: p === '30' ? 30 : p === '90' ? 90 : undefined,
    });
  };

  const toggleActive = async (id: string, active: boolean) => {
    setBusyId(id);
    setError(null);
    try {
      await (active ? deactivateSoftware(id) : reactivateSoftware(id));
      toast.success(active ? 'Logiciel désactivé.' : 'Logiciel réactivé.');
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const onExport = async () => {
    setExporting(true);
    setError(null);
    try {
      await exportSoftwareCsv(filters);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = filters.page ?? 1;

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Actifs logiciels</h1>
          <p>
            Licences, abonnements et installations — {total} {total === 1 ? 'élément' : 'éléments'}
          </p>
        </div>
        <div className="page-header__actions">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={exporting || total === 0}
            onClick={() => void onExport()}
            title="Exporte les logiciels correspondant aux filtres actuels (CSV pour Excel)"
          >
            {exporting ? 'Export…' : 'Exporter CSV'}
          </button>
          {canManage && (
            <Link to="/software/new" className="btn btn--primary">
              + Nouveau logiciel
            </Link>
          )}
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      <div className="card">
        <div className="filters filters--tasks">
          <input
            className="input"
            placeholder="Rechercher par nom, éditeur, version, fournisseur, clé…"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label="Rechercher un logiciel"
          />
          <Combobox<SoftwareCategory>
            value={filters.category ?? ''}
            onChange={(v) => update({ category: (v || undefined) as SoftwareCategory | undefined })}
            options={SOFTWARE_CATEGORY_OPTIONS}
            placeholder="Toutes les catégories"
          />
          <Combobox<string>
            value={filters.withoutTeam ? NO_TEAM : (filters.teamId ?? '')}
            onChange={(v) => update(teamFilter(v))}
            options={[...teamOptions, { value: NO_TEAM, label: 'Sans équipe' }]}
            placeholder="Toutes les équipes"
          />
          <Combobox<LicenseType>
            value={filters.licenseType ?? ''}
            onChange={(v) => update({ licenseType: (v || undefined) as LicenseType | undefined })}
            options={LICENSE_TYPE_OPTIONS}
            placeholder="Tous les types de licence"
          />
          <select
            className="select"
            value={preset}
            onChange={(e) => onPreset(e.target.value as ExpiryPreset)}
          >
            <option value="all">Toutes les échéances</option>
            <option value="expired">Expirées</option>
            <option value="30">Expirent dans 30 jours</option>
            <option value="90">Expirent dans 90 jours</option>
          </select>
          <select
            className="select"
            value={filters.active === undefined ? 'all' : filters.active ? 'active' : 'inactive'}
            onChange={(e) => {
              const v = e.target.value;
              update({ active: v === 'all' ? undefined : v === 'active' });
            }}
          >
            <option value="active">Actifs seulement</option>
            <option value="inactive">Inactifs seulement</option>
            <option value="all">Tous</option>
          </select>
        </div>

        <div className="table-wrap">
          {loading && !data ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="empty">
              <h3>Aucun logiciel trouvé</h3>
              <p>Ajustez les filtres ou enregistrez un nouveau logiciel.</p>
            </div>
          ) : (
            <table className="table table--clickable">
              <thead>
                <tr>
                  <th>Logiciel</th>
                  <th>Catégorie</th>
                  <th>Équipe</th>
                  <th>Licence</th>
                  <th>Postes</th>
                  <th>Échéance</th>
                  <th>Coût</th>
                  <th>Statut</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((s) => {
                  const seats = formatSeats(s._count.installations, s.seats);
                  return (
                    <tr
                      key={s.id}
                      className={s.active ? '' : 'is-inactive'}
                      onClick={() => navigate(`/software/${s.id}/edit`)}
                      title="Ouvrir la fiche"
                    >
                      <td>
                        <Link to={`/software/${s.id}/edit`}>
                          <strong>{s.name}</strong>
                        </Link>
                        <div className="muted table__sub">
                          {s.publisher}
                          {s.version && ` · ${s.version}`}
                        </div>
                      </td>
                      <td>
                        <Badge tone="type">{SOFTWARE_CATEGORY_LABEL[s.category]}</Badge>
                      </td>
                      <td>{teamById.get(s.teamId ?? '')?.name ?? '—'}</td>
                      <td>{LICENSE_TYPE_LABEL[s.licenseType]}</td>
                      <td>
                        <span className={seats.over ? 'text-danger' : ''}>{seats.text}</span>
                        {seats.over && (
                          <>
                            {' '}
                            <Badge tone="danger">Dépassement</Badge>
                          </>
                        )}
                      </td>
                      <td>
                        <ExpiryBadge expiryDate={s.expiryDate} autoRenew={s.autoRenew} />
                        {(s.renewalInterval || s.autoRenew) && (
                          <div className="muted table__sub">
                            {formatLicenceTerm(s.renewalInterval, s.renewalUnit, s.autoRenew)}
                          </div>
                        )}
                      </td>
                      <td>
                        {s.priceCents > 0 ? formatPrice(s.priceCents) : '—'}
                        {s.priceCents > 0 && s.billingPeriod !== 'ONE_TIME' && (
                          <div className="muted table__sub">
                            {BILLING_PERIOD_LABEL[s.billingPeriod]}
                          </div>
                        )}
                      </td>
                      <td>
                        {s.active ? (
                          <Badge tone="success">Actif</Badge>
                        ) : (
                          <Badge tone="neutral">Inactif</Badge>
                        )}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        {canManage && (
                          <div className="table__actions">
                            <Link to={`/software/${s.id}/edit`} className="btn btn--ghost btn--sm">
                              Modifier
                            </Link>
                            <button
                              type="button"
                              className={`btn btn--sm ${s.active ? 'btn--danger' : 'btn--success'}`}
                              disabled={busyId === s.id}
                              onClick={() => void toggleActive(s.id, s.active)}
                            >
                              {s.active ? 'Désactiver' : 'Réactiver'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {data && total > PAGE_SIZE && (
          <div className="pagination">
            <span>
              Page {currentPage} / {totalPages}
            </span>
            <div className="pagination__controls">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={currentPage <= 1}
                onClick={() => setFilters((f) => ({ ...f, page: currentPage - 1 }))}
              >
                Précédent
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={currentPage >= totalPages}
                onClick={() => setFilters((f) => ({ ...f, page: currentPage + 1 }))}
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
