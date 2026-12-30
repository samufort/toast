import { Injectable } from '@nestjs/common';
import { AssetTaskStatus, Prisma } from '@prisma/client';

import { hasPermission, type AuthUser } from '@abritek/toast-shared';

import { TaskAccess, taskTeamId } from '../../asset-tasks';
import { todayUtc } from '../../shared/domain/recurrence';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service';

/**
 * One aggregated payload for the home dashboard. Each section is present only
 * when the caller can see the underlying data, and the task section is scoped
 * by TaskAccess (own tasks and self-serve teams without TASK_READ_ALL) — the dashboard
 * never reveals more than the list pages would.
 */
@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async build(actor: AuthUser, months: number) {
    const access = await TaskAccess.load(this.prisma, actor);
    const [physical, software, tasks] = await Promise.all([
      hasPermission(actor, 'PHYSICAL_ASSET_READ') ? this.physical(months) : null,
      hasPermission(actor, 'SOFTWARE_ASSET_READ') ? this.software() : null,
      access.canEnter ? this.tasks(actor, access) : null,
    ]);
    return { generatedAt: new Date().toISOString(), months, physical, software, tasks };
  }

  // ---------------------------------------------------------------- physical

  private async physical(months: number) {
    const today = todayUtc();
    const in90 = addDays(today, 90);
    const since30 = addDays(today, -30);
    const monthStart = startOfMonthsAgo(months - 1);

    const [
      active,
      inactive,
      value,
      addedLast30,
      byTypeRaw,
      types,
      bySectorRaw,
      employeeOwned,
      perMonthRaw,
      warranties,
      expiredWarranties,
    ] = await Promise.all([
      this.prisma.physicalAsset.count({ where: { active: true } }),
      this.prisma.physicalAsset.count({ where: { active: false } }),
      this.prisma.physicalAsset.aggregate({ where: { active: true }, _sum: { priceCents: true } }),
      this.prisma.physicalAsset.count({ where: { active: true, createdAt: { gte: since30 } } }),
      this.prisma.physicalAsset.groupBy({
        by: ['typeId'],
        where: { active: true },
        _count: { _all: true },
      }),
      this.prisma.assetType.findMany({ select: { id: true, label: true, order: true } }),
      this.prisma.physicalAsset.groupBy({
        by: ['ownerSector'],
        where: { active: true, ownerType: 'SECTOR' },
        _count: { _all: true },
      }),
      this.prisma.physicalAsset.count({ where: { active: true, ownerType: 'EMPLOYEE' } }),
      // Month bucketing is the kind of thing Prisma's query API can't do — raw SQL is the documented escape hatch.
      this.prisma.$queryRaw<{ month: string; count: number }[]>(Prisma.sql`
          SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') AS month, count(*)::int AS count
          FROM "PhysicalAsset"
          WHERE "createdAt" >= ${monthStart}
          GROUP BY 1
          ORDER BY 1
        `),
      this.prisma.physicalAsset.findMany({
        where: { active: true, warrantyEndDate: { gte: today, lte: in90 } },
        select: {
          id: true,
          identifier: true,
          label: true,
          typeId: true,
          brand: true,
          model: true,
          warrantyEndDate: true,
        },
        orderBy: { warrantyEndDate: 'asc' },
        take: 10,
      }),
      this.prisma.physicalAsset.count({ where: { active: true, warrantyEndDate: { lt: today } } }),
    ]);

    const typeById = new Map(types.map((t) => [t.id, t]));
    const byType = byTypeRaw
      .map((r) => ({
        typeId: r.typeId,
        label: typeById.get(r.typeId)?.label ?? '—',
        count: r._count._all,
      }))
      .sort((a, b) => b.count - a.count);
    const bySector = bySectorRaw
      .filter((r) => r.ownerSector)
      .map((r) => ({ sector: r.ownerSector as string, count: r._count._all }))
      .sort((a, b) => b.count - a.count);

    return {
      active,
      inactive,
      totalValueCents: value._sum.priceCents ?? 0,
      addedLast30,
      byType,
      bySector,
      employeeOwned,
      createdPerMonth: fillMonths(perMonthRaw, months),
      warrantiesExpiring: warranties,
      expiredWarranties,
    };
  }

  // ---------------------------------------------------------------- software

  private async software() {
    const today = todayUtc();
    const in90 = addDays(today, 90);
    const rows = await this.prisma.softwareAsset.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        publisher: true,
        version: true,
        category: true,
        licenseType: true,
        seats: true,
        priceCents: true,
        billingPeriod: true,
        expiryDate: true,
        autoRenew: true,
        _count: { select: { installations: true } },
        installations: { select: { priceCents: true } },
      },
    });

    let annualCostCents = 0;
    let oneTimeCents = 0;
    const byCategory = new Map<
      string,
      { category: string; count: number; annualCostCents: number }
    >();
    let totalSeats = 0;
    let usedSeats = 0;
    let overAllocated = 0;

    for (const r of rows) {
      // Seat-level prices are additive to the licence price, per billing period.
      const perPeriod =
        r.priceCents + r.installations.reduce((sum, i) => sum + (i.priceCents ?? 0), 0);
      const annual =
        r.billingPeriod === 'MONTHLY'
          ? perPeriod * 12
          : r.billingPeriod === 'YEARLY'
            ? perPeriod
            : 0;
      if (r.billingPeriod === 'ONE_TIME') oneTimeCents += perPeriod;
      annualCostCents += annual;
      const c = byCategory.get(r.category) ?? {
        category: r.category,
        count: 0,
        annualCostCents: 0,
      };
      c.count++;
      c.annualCostCents += annual;
      byCategory.set(r.category, c);
      if (r.seats !== null) {
        totalSeats += r.seats;
        usedSeats += r._count.installations;
        if (r._count.installations > r.seats) overAllocated++;
      }
    }

    const expiring = rows
      .filter((r) => r.expiryDate && r.expiryDate <= in90)
      .sort((a, b) => (a.expiryDate as Date).getTime() - (b.expiryDate as Date).getTime())
      .slice(0, 10)
      .map((r) => ({
        id: r.id,
        name: r.name,
        publisher: r.publisher,
        version: r.version,
        expiryDate: r.expiryDate,
        autoRenew: r.autoRenew,
      }));
    const expiredCount = rows.filter(
      (r) => r.expiryDate && r.expiryDate < today && !r.autoRenew,
    ).length;
    // Auto-renewing licences still show in the list (someone pays), but don't count as "to renew".
    const manualExpiring = expiring.filter((r) => !r.autoRenew).length;

    const seats = rows
      .filter((r) => r.seats !== null)
      .map((r) => ({
        id: r.id,
        name: r.name,
        seats: r.seats as number,
        used: r._count.installations,
      }))
      .sort((a, b) => b.used / b.seats - a.used / a.seats)
      .slice(0, 8);

    return {
      active: rows.length,
      annualCostCents,
      oneTimeCents,
      byCategory: [...byCategory.values()].sort(
        (a, b) => b.annualCostCents - a.annualCostCents || b.count - a.count,
      ),
      expiring,
      expiredCount,
      manualExpiring,
      seats,
      totalSeats,
      usedSeats,
      overAllocated,
    };
  }

  // ---------------------------------------------------------------- tasks

  private async tasks(actor: AuthUser, access: TaskAccess) {
    const today = todayUtc();
    const in7 = addDays(today, 7);
    const in30 = addDays(today, 30);
    const since30 = addDays(today, -30);
    const scope = access.readsAll ? 'all' : access.hasTeams ? 'team' : 'mine';
    // Beyond "mine", the figures mix several people's tasks: break out the caller's share.
    const shared = scope !== 'mine';

    const base: Prisma.AssetTaskWhereInput = {
      active: true,
      asset: { active: true },
      AND: [access.where()],
    };
    const scheduled: Prisma.AssetTaskWhereInput = { ...base, status: AssetTaskStatus.SCHEDULED };

    const [
      overdue,
      dueThisWeek,
      dueThisMonth,
      noDueDate,
      unassigned,
      doneLast30,
      rows,
      teams,
      mineOverdue,
      mineUpcoming,
    ] = await Promise.all([
      this.prisma.assetTask.count({ where: { ...scheduled, dueDate: { lt: today } } }),
      this.prisma.assetTask.count({ where: { ...scheduled, dueDate: { gte: today, lte: in7 } } }),
      this.prisma.assetTask.count({ where: { ...scheduled, dueDate: { gte: today, lte: in30 } } }),
      this.prisma.assetTask.count({ where: { ...scheduled, dueDate: null } }),
      shared
        ? this.prisma.assetTask.count({ where: { ...scheduled, assigneeId: null } })
        : Promise.resolve(null),
      this.prisma.assetTask.count({ where: { ...base, lastDoneAt: { gte: since30 } } }),
      this.prisma.assetTask.findMany({
        where: scheduled,
        select: { teamId: true, dueDate: true, asset: { select: { teamId: true } } },
      }),
      this.prisma.team.findMany({ select: { id: true, name: true } }),
      shared
        ? this.prisma.assetTask.count({
            where: { ...scheduled, assigneeId: actor.id, dueDate: { lt: today } },
          })
        : Promise.resolve(null),
      shared
        ? this.prisma.assetTask.count({
            where: { ...scheduled, assigneeId: actor.id, dueDate: { gte: today, lte: in30 } },
          })
        : Promise.resolve(null),
    ]);

    const teamName = new Map(teams.map((t) => [t.id, t.name]));
    const byTeamMap = new Map<
      string,
      { teamId: string | null; name: string; overdue: number; upcoming: number }
    >();
    for (const r of rows) {
      const teamId = taskTeamId(r);
      const key = teamId ?? '__none';
      const entry = byTeamMap.get(key) ?? {
        teamId,
        name: teamId ? (teamName.get(teamId) ?? '—') : 'Sans équipe',
        overdue: 0,
        upcoming: 0,
      };
      if (r.dueDate && r.dueDate < today) entry.overdue++;
      else entry.upcoming++;
      byTeamMap.set(key, entry);
    }
    const byTeam = [...byTeamMap.values()].sort(
      (a, b) => b.overdue - a.overdue || b.upcoming - a.upcoming,
    );

    return {
      scope,
      overdue,
      dueThisWeek,
      dueThisMonth,
      noDueDate,
      unassigned,
      doneLast30,
      byTeam,
      mine: shared ? { overdue: mineOverdue ?? 0, upcoming: mineUpcoming ?? 0 } : null,
    };
  }
}

function addDays(d: Date, n: number): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + n));
}

function startOfMonthsAgo(n: number): Date {
  const t = todayUtc();
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - n, 1));
}

/** Zero-fill the last `months` months so the trend has a fixed-width x axis. */
function fillMonths(
  rows: { month: string; count: number }[],
  months: number,
): { month: string; count: number }[] {
  const byMonth = new Map(rows.map((r) => [r.month, Number(r.count)]));
  const out: { month: string; count: number }[] = [];
  const t = todayUtc();
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    out.push({ month: key, count: byMonth.get(key) ?? 0 });
  }
  return out;
}
