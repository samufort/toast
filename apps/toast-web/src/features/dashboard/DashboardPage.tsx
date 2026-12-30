import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import type { Dashboard } from '@abritek/toast-shared';

import { useAssetTypes } from '@/features/asset-types';
import { useAuth } from '@/features/auth';
import { ExpiryBadge } from '@/features/software';
import { getDashboard } from '@/shared/api/api';
import { usePageTitle } from '@/shared/hooks';
import { formatPrice, SOFTWARE_CATEGORY_LABEL } from '@/shared/labels';
import { BarList, ChartCard, StackedBarList, StatTile } from '@/shared/ui/Charts';

function compactPrice(cents: number): string {
  const v = cents / 100;
  if (v >= 1_000_000)
    return `${(v / 1_000_000).toLocaleString('fr-CA', { maximumFractionDigits: 1 })} M$`;
  if (v >= 10_000) return `${Math.round(v / 1000).toLocaleString('fr-CA')} k$`;
  return formatPrice(cents);
}

export function DashboardPage() {
  const { user, hasPermission } = useAuth();
  const { byId: typeById } = useAssetTypes();
  const navigate = useNavigate();
  usePageTitle('Tableau de bord');

  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getDashboard(12));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const nothingVisible =
    !hasPermission('PHYSICAL_ASSET_READ') &&
    !hasPermission('SOFTWARE_ASSET_READ') &&
    !hasPermission('TASK_READ_OWN');

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    const name = user?.displayName?.split(' ')[0];
    const salut = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
    return name ? `${salut}, ${name}.` : `${salut}.`;
  }, [user]);

  const p = data?.physical ?? null;
  const s = data?.software ?? null;
  const t = data?.tasks ?? null;

  return (
    <>
      <div className="page-header">
        <div className="page-header__title">
          <h1>Tableau de bord</h1>
          <p>{greeting} Vue d’ensemble du parc, des licences et de l’entretien planifié.</p>
        </div>
      </div>

      {error && <div className="banner banner--error">{error}</div>}

      {nothingVisible && (
        <div className="card">
          <div className="card__body empty">
            <h3>Aucune section à afficher</h3>
            <p>Vos permissions ne donnent accès ni aux actifs, ni aux logiciels, ni aux tâches.</p>
          </div>
        </div>
      )}

      {loading && !data && (
        <div className="empty">
          <span className="spinner" />
        </div>
      )}

      <div className={`dash ${loading && data ? 'is-refreshing' : ''}`}>
        {/* ---------- KPI row ---------- */}
        {data && (
          <div className="kpi-row">
            {p && (
              <>
                <StatTile
                  label="Actifs physiques en service"
                  value={p.active.toLocaleString('fr-CA')}
                  hint={
                    p.addedLast30 > 0
                      ? `+${p.addedLast30} ces 30 derniers jours`
                      : `${p.inactive} inactif${p.inactive > 1 ? 's' : ''}`
                  }
                  onClick={() => navigate('/assets')}
                />
                <StatTile
                  label="Valeur du parc"
                  value={compactPrice(p.totalValueCents)}
                  hint="Prix d’achat des actifs en service"
                />
                <StatTile
                  label="Garanties à surveiller"
                  value={String(p.warrantiesExpiring.length)}
                  hint={
                    p.expiredWarranties > 0
                      ? `${p.expiredWarranties} déjà échue${p.expiredWarranties > 1 ? 's' : ''}`
                      : 'Échéance dans 90 jours'
                  }
                  tone={p.warrantiesExpiring.length > 0 ? 'warning' : 'neutral'}
                />
              </>
            )}
            {s && (
              <>
                <StatTile
                  label="Licences actives"
                  value={String(s.active)}
                  hint={
                    s.totalSeats > 0
                      ? `${s.usedSeats} / ${s.totalSeats} postes utilisés`
                      : undefined
                  }
                  tone={s.overAllocated > 0 ? 'danger' : 'neutral'}
                  onClick={() => navigate('/software')}
                />
                <StatTile
                  label="Coût logiciel annuel"
                  value={compactPrice(s.annualCostCents)}
                  hint="Abonnements mensuels ×12 + annuels"
                />
                <StatTile
                  label="Licences à renouveler"
                  value={String(s.manualExpiring)}
                  hint={
                    s.expiredCount > 0
                      ? `${s.expiredCount} expirée${s.expiredCount > 1 ? 's' : ''}`
                      : s.expiring.length > s.manualExpiring
                        ? `+ ${s.expiring.length - s.manualExpiring} en renouvellement auto`
                        : 'Dans les 90 jours, hors renouvellement auto'
                  }
                  tone={
                    s.expiredCount > 0 ? 'danger' : s.manualExpiring > 0 ? 'warning' : 'neutral'
                  }
                  onClick={() => navigate('/software?expiry=90')}
                />
              </>
            )}
            {t && (
              <>
                <StatTile
                  label={t.scope === 'mine' ? 'Mes tâches en retard' : 'Tâches en retard'}
                  value={String(t.overdue)}
                  hint={
                    t.mine && t.mine.overdue > 0
                      ? `dont ${t.mine.overdue} à moi`
                      : t.scope === 'mine'
                        ? 'Assignées à moi'
                        : undefined
                  }
                  tone={t.overdue > 0 ? 'danger' : 'success'}
                  onClick={() => navigate('/tasks')}
                />
                <StatTile
                  label="À faire cette semaine"
                  value={String(t.dueThisWeek)}
                  hint={`${t.dueThisMonth} dans les 30 jours`}
                  tone={t.dueThisWeek > 0 ? 'warning' : 'neutral'}
                  onClick={() => navigate('/tasks')}
                />
                <StatTile
                  label="Effectuées (30 jours)"
                  value={String(t.doneLast30)}
                  hint={
                    t.unassigned !== null && t.unassigned > 0
                      ? `${t.unassigned} planifiée${t.unassigned > 1 ? 's' : ''} sans assigné`
                      : undefined
                  }
                  tone="success"
                />
              </>
            )}
          </div>
        )}

        {/* ---------- charts grid ---------- */}
        {data && (
          <div className="dash-grid">
            {t && t.byTeam.length > 0 && (
              <ChartCard
                title="Tâches planifiées par équipe"
                subtitle={
                  t.scope === 'mine'
                    ? 'Vos tâches seulement'
                    : 'En retard vs à venir, sur les actifs en service'
                }
                chart={
                  <StackedBarList
                    data={t.byTeam.map((r) => ({
                      key: r.teamId ?? 'none',
                      label: r.name,
                      a: r.overdue,
                      b: r.upcoming,
                    }))}
                    seriesA="En retard"
                    seriesB="À venir"
                  />
                }
                action={
                  <Link to="/tasks" className="btn btn--ghost btn--sm">
                    Ouvrir les tâches
                  </Link>
                }
              />
            )}

            {p && (
              <ChartCard
                title="Garanties qui échoient"
                subtitle="Dans les 90 prochains jours"
                empty={p.warrantiesExpiring.length === 0}
                chart={
                  <div className="table-wrap">
                    <table className="table table--compact table--clickable">
                      <thead>
                        <tr>
                          <th>Actif</th>
                          <th>Type</th>
                          <th>Fin de garantie</th>
                        </tr>
                      </thead>
                      <tbody>
                        {p.warrantiesExpiring.map((a) => (
                          <tr key={a.id} onClick={() => navigate(`/assets/${a.id}/edit`)}>
                            <td>
                              <span className="table__id">{a.identifier}</span>
                              <div className="muted table__sub">
                                {a.label ?? `${a.brand} ${a.model}`}
                              </div>
                            </td>
                            <td>{typeById.get(a.typeId)?.label ?? '—'}</td>
                            <td>
                              <ExpiryBadge expiryDate={a.warrantyEndDate} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                }
              />
            )}

            {s && (
              <ChartCard
                title="Licences à renouveler"
                subtitle="Expirées ou expirant dans 90 jours"
                empty={s.expiring.length === 0}
                chart={
                  <div className="table-wrap">
                    <table className="table table--compact table--clickable">
                      <thead>
                        <tr>
                          <th>Logiciel</th>
                          <th>Échéance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.expiring.map((r) => (
                          <tr key={r.id} onClick={() => navigate(`/software/${r.id}/edit`)}>
                            <td>
                              <strong>{r.name}</strong>
                              <div className="muted table__sub">
                                {r.publisher}
                                {r.version && ` · ${r.version}`}
                              </div>
                            </td>
                            <td>
                              <ExpiryBadge expiryDate={r.expiryDate} autoRenew={r.autoRenew} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                }
              />
            )}

            {s && s.byCategory.length > 0 && (
              <ChartCard
                title="Coût logiciel annuel par catégorie"
                subtitle={
                  s.oneTimeCents > 0
                    ? `Hors ${compactPrice(s.oneTimeCents)} de licences perpétuelles`
                    : 'Abonnements seulement'
                }
                empty={s.byCategory.every((c) => c.annualCostCents === 0)}
                chart={
                  <BarList
                    data={s.byCategory
                      .filter((c) => c.annualCostCents > 0)
                      .map((c) => ({
                        key: c.category,
                        label: SOFTWARE_CATEGORY_LABEL[c.category],
                        value: c.annualCostCents,
                        secondary: `${c.count} licence${c.count > 1 ? 's' : ''}`,
                      }))}
                    format={(v) => formatPrice(v)}
                    onSelect={(d) => navigate(`/software?category=${d.key}`)}
                  />
                }
              />
            )}
          </div>
        )}
      </div>
    </>
  );
}
