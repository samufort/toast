import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { OwnerType, Prisma, Sector, SoftwareAsset, SoftwareHistoryAction } from '@prisma/client';

import type {
  AuthUser,
  InstallationPayload,
  InstallationUpdatePayload,
  SoftwareListFilters,
  SoftwarePayload,
  SoftwareUpdatePayload,
} from '@abritek/toast-shared';

import { OWNER_TYPE_LABEL, SECTOR_LABEL } from '../../shared/application/owner-labels';
import {
  addRecurrence,
  normalizeRecurrence,
  toDateOnly,
  todayUtc,
} from '../../shared/domain/recurrence';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service';
import { TeamsService } from '../../teams';
import {
  BILLING_PERIOD_LABEL,
  LICENSE_TYPE_LABEL,
  RECURRENCE_UNIT_LABEL,
  SOFTWARE_CATEGORY_LABEL,
} from './software-labels';

/** Columns that participate in the UPDATED diff. Mirror in SOFTWARE_FIELD_LABEL (web). */
const DIFF_FIELDS = [
  'name',
  'publisher',
  'version',
  'teamId',
  'category',
  'licenseType',
  'seats',
  'licenseKey',
  'purchaseDate',
  'expiryDate',
  'renewalInterval',
  'renewalUnit',
  'autoRenew',
  'priceCents',
  'billingPeriod',
  'supplier',
  'prextraInvoice',
  'ownerType',
  'ownerEmployee',
  'ownerSector',
  'notes',
] as const satisfies readonly (keyof SoftwareAsset)[];

/** Every read carries the seat usage so the UI can flag over-allocation. */
const LIST_INCLUDE = {
  _count: { select: { installations: true } },
} satisfies Prisma.SoftwareAssetInclude;

const INSTALLATION_INCLUDE = {
  physicalAsset: {
    select: { id: true, identifier: true, typeId: true, brand: true, model: true, active: true },
  },
} satisfies Prisma.SoftwareInstallationInclude;

/** "Marie Tremblay (LAP-042)" / "Marie Tremblay" / "LAP-042" for history rows. */
function seatLabel(assigneeName: string | null, identifier: string | null): string {
  if (assigneeName && identifier) return `${assigneeName} (${identifier})`;
  return assigneeName ?? identifier ?? '—';
}

type DiffValue = string | number | boolean | null;

/** Seat-level prices summed per licence, merged into list/get payloads as `seatCostCents`. */
type WithSeatCost<T> = T & { seatCostCents: number };

@Injectable()
export class SoftwareService {
  private readonly log = new Logger(SoftwareService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly teams: TeamsService,
  ) {}

  private async seatCosts(ids: string[]): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.softwareInstallation.groupBy({
      by: ['softwareAssetId'],
      where: { softwareAssetId: { in: ids }, priceCents: { not: null } },
      _sum: { priceCents: true },
    });
    return new Map(rows.map((r) => [r.softwareAssetId, r._sum.priceCents ?? 0]));
  }

  private async withSeatCost<T extends { id: string }>(rows: T[]): Promise<WithSeatCost<T>[]> {
    const costs = await this.seatCosts(rows.map((r) => r.id));
    return rows.map((r) => ({ ...r, seatCostCents: costs.get(r.id) ?? 0 }));
  }

  private buildWhere(f: SoftwareListFilters): Prisma.SoftwareAssetWhereInput {
    const where: Prisma.SoftwareAssetWhereInput = {};
    if (f.category) where.category = f.category;
    if (f.withoutTeam) where.teamId = null;
    else if (f.teamId) where.teamId = f.teamId;
    if (f.licenseType) where.licenseType = f.licenseType;
    if (f.active !== undefined) where.active = f.active;

    const expiry: Prisma.DateTimeNullableFilter = {};
    if (f.expired) expiry.lt = todayUtc();
    if (f.expiringWithinDays) {
      const until = todayUtc();
      until.setUTCDate(until.getUTCDate() + f.expiringWithinDays);
      expiry.gte = todayUtc();
      expiry.lte = until;
    }
    if (expiry.lt || expiry.lte) where.expiryDate = expiry;

    if (f.search) {
      const s = f.search;
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { publisher: { contains: s, mode: 'insensitive' } },
        { version: { contains: s, mode: 'insensitive' } },
        { supplier: { contains: s, mode: 'insensitive' } },
        { licenseKey: { contains: s, mode: 'insensitive' } },
        { ownerEmployee: { contains: s, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async list(f: SoftwareListFilters) {
    const where = this.buildWhere(f);
    const page = f.page ?? 1;
    const pageSize = f.pageSize ?? 25;
    const [items, total] = await Promise.all([
      this.prisma.softwareAsset.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: LIST_INCLUDE,
        orderBy: [{ active: 'desc' }, { name: 'asc' }, { version: 'asc' }],
      }),
      this.prisma.softwareAsset.count({ where }),
    ]);
    return { items: await this.withSeatCost(items), total, page, pageSize };
  }

  async get(id: string) {
    const row = await this.prisma.softwareAsset.findUnique({
      where: { id },
      include: LIST_INCLUDE,
    });
    if (!row) throw new NotFoundException(`Actif logiciel ${id} introuvable.`);
    const [withCost] = await this.withSeatCost([row]);
    return withCost;
  }

  async getHistory(id: string) {
    await this.get(id);
    return this.prisma.softwareAssetHistory.findMany({
      where: { softwareAssetId: id },
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { id: true, email: true, displayName: true } } },
    });
  }

  async create(dto: SoftwarePayload, actor: AuthUser) {
    const data = this.buildWriteData(dto);
    await this.teams.assertExists(dto.teamId);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.softwareAsset.create({
        data: { ...data, createdById: actor.id },
        include: LIST_INCLUDE,
      });
      await tx.softwareAssetHistory.create({
        data: {
          softwareAssetId: row.id,
          actorId: actor.id,
          action: SoftwareHistoryAction.CREATED,
          changes: {},
        },
      });
      return { ...row, seatCostCents: 0 };
    });
  }

  async update(id: string, dto: SoftwareUpdatePayload, actor: AuthUser) {
    const existing = await this.get(id);
    const merged = { ...existing, ...stripUndefined(dto) } as unknown as SoftwarePayload & {
      purchaseDate: string | Date | null;
      expiryDate: string | Date | null;
    };
    const data = this.buildWriteData(merged);
    if (dto.teamId && dto.teamId !== existing.teamId) await this.teams.assertExists(dto.teamId);
    const diff = computeDiff(existing, data);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.softwareAsset.update({ where: { id }, data, include: LIST_INCLUDE });
      if (Object.keys(diff).length > 0) {
        await tx.softwareAssetHistory.create({
          data: {
            softwareAssetId: id,
            actorId: actor.id,
            action: SoftwareHistoryAction.UPDATED,
            changes: diff,
          },
        });
      }
      return { ...updated, seatCostCents: existing.seatCostCents };
    });
  }

  async setActive(id: string, active: boolean, actor: AuthUser) {
    const existing = await this.get(id);
    if (existing.active === active) return existing;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.softwareAsset.update({
        where: { id },
        data: { active },
        include: LIST_INCLUDE,
      });
      await tx.softwareAssetHistory.create({
        data: {
          softwareAssetId: id,
          actorId: actor.id,
          action: active ? SoftwareHistoryAction.REACTIVATED : SoftwareHistoryAction.DEACTIVATED,
          changes: {},
        },
      });
      return { ...updated, seatCostCents: existing.seatCostCents };
    });
  }

  // ---- installations ----

  async listInstallations(softwareAssetId: string) {
    await this.get(softwareAssetId);
    return this.prisma.softwareInstallation.findMany({
      where: { softwareAssetId },
      include: INSTALLATION_INCLUDE,
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Software installed on one device — for the physical asset's "Logiciels" tab. */
  async listForPhysicalAsset(physicalAssetId: string) {
    const asset = await this.prisma.physicalAsset.findUnique({
      where: { id: physicalAssetId },
      select: { id: true },
    });
    if (!asset) throw new NotFoundException(`Actif ${physicalAssetId} introuvable.`);
    return this.prisma.softwareInstallation.findMany({
      where: { physicalAssetId },
      include: {
        softwareAsset: {
          select: {
            id: true,
            name: true,
            publisher: true,
            version: true,
            category: true,
            licenseType: true,
            expiryDate: true,
            active: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addInstallation(softwareAssetId: string, dto: InstallationPayload, actor: AuthUser) {
    const sw = await this.get(softwareAssetId);
    const assigneeName = dto.assigneeName?.trim() || null;
    const physicalAssetId = dto.physicalAssetId ?? null;
    if (!assigneeName && !physicalAssetId) {
      throw new BadRequestException('Indiquez une personne, un appareil, ou les deux.');
    }
    const device = physicalAssetId
      ? await this.prisma.physicalAsset.findUnique({
          where: { id: physicalAssetId },
          select: { id: true, identifier: true },
        })
      : null;
    if (physicalAssetId && !device) throw new BadRequestException('Actif physique introuvable.');
    if (sw.seats !== null && sw._count.installations >= sw.seats) {
      throw new ConflictException(
        `Toutes les licences sont utilisées (${sw.seats}/${sw.seats}). Retirez une attribution ou augmentez le nombre de postes.`,
      );
    }
    // Same person twice on the same licence (without a device to tell them apart) is a mistake.
    if (assigneeName && !physicalAssetId) {
      const dup = await this.prisma.softwareInstallation.findFirst({
        where: {
          softwareAssetId,
          physicalAssetId: null,
          assigneeName: { equals: assigneeName, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (dup) throw new ConflictException(`${assigneeName} a déjà un poste sur ce logiciel.`);
    }
    const label = seatLabel(assigneeName, device?.identifier ?? null);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.softwareInstallation.create({
          data: {
            softwareAssetId,
            assigneeName,
            physicalAssetId,
            installedAt: dto.installedAt ? toDateOnly(dto.installedAt) : null,
            purchaseDate: dto.purchaseDate ? toDateOnly(dto.purchaseDate) : null,
            priceCents: dto.priceCents ?? null,
            licenseKey: dto.licenseKey?.trim() || null,
            notes: dto.notes?.trim() || null,
          },
          include: INSTALLATION_INCLUDE,
        });
        await tx.softwareAssetHistory.create({
          data: {
            softwareAssetId,
            actorId: actor.id,
            action: SoftwareHistoryAction.INSTALLATION_ADDED,
            changes: { installation: { from: null, to: label } },
          },
        });
        return row;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException(
          `Ce logiciel est déjà attribué à ${device?.identifier ?? label}.`,
        );
      }
      throw e;
    }
  }

  /**
   * Roll the expiry forward by one contract term and record it. Used after a
   * manual renewal (or to acknowledge an automatic one). Without a term the
   * caller must edit expiryDate directly, so we refuse rather than guess.
   */
  async renew(id: string, actor: AuthUser) {
    const existing = await this.get(id);
    if (!existing.renewalInterval || !existing.renewalUnit) {
      throw new BadRequestException(
        'Aucune récurrence de renouvellement définie : modifiez la date d’échéance directement.',
      );
    }
    const today = todayUtc();
    // From the current expiry if it is still ahead, otherwise from today (a late renewal
    // restarts the clock rather than leaving the licence "expired" for a full term).
    const base = existing.expiryDate && existing.expiryDate >= today ? existing.expiryDate : today;
    let next = addRecurrence(base, existing.renewalInterval, existing.renewalUnit);
    // Guard against a stale past expiry several terms behind.
    while (next <= today)
      next = addRecurrence(next, existing.renewalInterval, existing.renewalUnit);
    const from = existing.expiryDate ? existing.expiryDate.toISOString().slice(0, 10) : null;
    const to = next.toISOString().slice(0, 10);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.softwareAsset.update({
        where: { id },
        data: { expiryDate: next },
        include: LIST_INCLUDE,
      });
      await tx.softwareAssetHistory.create({
        data: {
          softwareAssetId: id,
          actorId: actor.id,
          action: SoftwareHistoryAction.RENEWED,
          changes: { expiryDate: { from, to } },
        },
      });
      return { ...updated, seatCostCents: existing.seatCostCents };
    });
  }

  /**
   * Nightly job (see RenewalCron): every active licence with autoRenew,
   * a term and an expiry already behind us gets its expiryDate rolled forward
   * until it is in the future, with a RENEWED row attributed to the system
   * (actorId null) and marked as automatic. Idempotent — a second run the same
   * day finds nothing to do.
   */
  async rollAutoRenewals(): Promise<number> {
    const today = todayUtc();
    const due = await this.prisma.softwareAsset.findMany({
      where: {
        active: true,
        autoRenew: true,
        renewalInterval: { not: null },
        renewalUnit: { not: null },
        expiryDate: { lt: today },
      },
      select: { id: true, name: true, expiryDate: true, renewalInterval: true, renewalUnit: true },
    });
    for (const r of due) {
      let next = r.expiryDate as Date;
      while (next < today) next = addRecurrence(next, r.renewalInterval as number, r.renewalUnit!);
      const from = (r.expiryDate as Date).toISOString().slice(0, 10);
      const to = next.toISOString().slice(0, 10);
      await this.prisma.$transaction(async (tx) => {
        await tx.softwareAsset.update({ where: { id: r.id }, data: { expiryDate: next } });
        await tx.softwareAssetHistory.create({
          data: {
            softwareAssetId: r.id,
            actorId: null,
            action: SoftwareHistoryAction.RENEWED,
            changes: {
              expiryDate: { from, to },
              trigger: { from: null, to: 'Renouvellement automatique' },
            },
          },
        });
      });
      this.log.log(`Renouvellement automatique : ${r.name} ${from} → ${to}`);
    }
    return due.length;
  }

  /** Edit a seat's details. Changes to price/key/date are audited as UPDATED on the licence. */
  async updateInstallation(
    softwareAssetId: string,
    installationId: string,
    dto: InstallationUpdatePayload,
    actor: AuthUser,
  ) {
    const row = await this.prisma.softwareInstallation.findFirst({
      where: { id: installationId, softwareAssetId },
      include: INSTALLATION_INCLUDE,
    });
    if (!row) throw new NotFoundException(`Attribution ${installationId} introuvable.`);
    const assigneeName =
      dto.assigneeName === undefined ? row.assigneeName : dto.assigneeName?.trim() || null;
    if (!assigneeName && !row.physicalAssetId) {
      throw new BadRequestException('Une attribution doit garder une personne ou un appareil.');
    }
    const data = {
      assigneeName,
      installedAt:
        dto.installedAt === undefined
          ? undefined
          : dto.installedAt
            ? toDateOnly(dto.installedAt)
            : null,
      purchaseDate:
        dto.purchaseDate === undefined
          ? undefined
          : dto.purchaseDate
            ? toDateOnly(dto.purchaseDate)
            : null,
      priceCents: dto.priceCents === undefined ? undefined : dto.priceCents,
      licenseKey: dto.licenseKey === undefined ? undefined : dto.licenseKey?.trim() || null,
      notes: dto.notes === undefined ? undefined : dto.notes?.trim() || null,
    };
    const label = seatLabel(row.assigneeName, row.physicalAsset?.identifier ?? null);
    const diff: Record<string, { from: unknown; to: unknown }> = {};
    const before: Record<string, unknown> = {
      assigneeName: row.assigneeName,
      installedAt: row.installedAt ? row.installedAt.toISOString().slice(0, 10) : null,
      purchaseDate: row.purchaseDate ? row.purchaseDate.toISOString().slice(0, 10) : null,
      priceCents: row.priceCents,
      licenseKey: row.licenseKey,
      notes: row.notes,
    };
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) continue;
      const after = v instanceof Date ? v.toISOString().slice(0, 10) : v;
      if (before[k] !== after) diff[`seat.${k}`] = { from: before[k] ?? null, to: after ?? null };
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.softwareInstallation.update({
        where: { id: row.id },
        data,
        include: INSTALLATION_INCLUDE,
      });
      if (Object.keys(diff).length) {
        await tx.softwareAssetHistory.create({
          data: {
            softwareAssetId,
            actorId: actor.id,
            action: SoftwareHistoryAction.UPDATED,
            changes: { installation: { from: label, to: label }, ...diff } as Prisma.JsonObject,
          },
        });
      }
      return updated;
    });
  }

  async removeInstallation(softwareAssetId: string, installationId: string, actor: AuthUser) {
    const row = await this.prisma.softwareInstallation.findFirst({
      where: { id: installationId, softwareAssetId },
      include: INSTALLATION_INCLUDE,
    });
    if (!row) throw new NotFoundException(`Installation ${installationId} introuvable.`);
    await this.prisma.$transaction(async (tx) => {
      await tx.softwareInstallation.delete({ where: { id: row.id } });
      await tx.softwareAssetHistory.create({
        data: {
          softwareAssetId,
          actorId: actor.id,
          action: SoftwareHistoryAction.INSTALLATION_REMOVED,
          changes: {
            installation: {
              from: seatLabel(row.assigneeName, row.physicalAsset?.identifier ?? null),
              to: null,
            },
          },
        },
      });
    });
    return { id: row.id };
  }

  // ---- CSV ----

  async exportCsv(f: SoftwareListFilters): Promise<string> {
    const rows = await this.withSeatCost(
      await this.prisma.softwareAsset.findMany({
        where: this.buildWhere(f),
        include: { ...LIST_INCLUDE, team: { select: { name: true } } },
        orderBy: [{ active: 'desc' }, { name: 'asc' }],
      }),
    );
    const header = [
      'Nom',
      'Éditeur',
      'Version',
      'Équipe',
      'Catégorie',
      'Type de licence',
      'Postes',
      'Postes attribués',
      'Clé de licence',
      'Date d’achat',
      'Échéance / renouvellement',
      'Récurrence',
      'Renouvellement auto',
      'Prix (CAD)',
      'Coût des attributions (CAD)',
      'Facturation',
      'Fournisseur',
      'Facture Prextra',
      'Type de propriétaire',
      'Propriétaire',
      'Notes',
      'Actif',
      'Créé le',
    ];
    const lines = rows.map((r) => [
      r.name,
      r.publisher,
      r.version ?? '',
      r.team?.name ?? '',
      SOFTWARE_CATEGORY_LABEL[r.category],
      LICENSE_TYPE_LABEL[r.licenseType],
      r.seats === null ? 'Illimité' : String(r.seats),
      String(r._count.installations),
      r.licenseKey ?? '',
      isoDate(r.purchaseDate),
      isoDate(r.expiryDate),
      r.renewalInterval && r.renewalUnit
        ? `${r.renewalInterval} ${RECURRENCE_UNIT_LABEL[r.renewalUnit]}`
        : '',
      r.autoRenew ? 'Oui' : 'Non',
      (r.priceCents / 100).toFixed(2).replace('.', ','),
      (r.seatCostCents / 100).toFixed(2).replace('.', ','),
      BILLING_PERIOD_LABEL[r.billingPeriod],
      r.supplier ?? '',
      r.prextraInvoice ?? '',
      r.ownerType ? OWNER_TYPE_LABEL[r.ownerType] : '',
      r.ownerType === 'SECTOR'
        ? r.ownerSector
          ? SECTOR_LABEL[r.ownerSector]
          : ''
        : (r.ownerEmployee ?? ''),
      r.notes ?? '',
      r.active ? 'Oui' : 'Non',
      isoDate(r.createdAt),
    ]);
    return '﻿' + [header, ...lines].map((l) => l.map(csvCell).join(';')).join('\r\n') + '\r\n';
  }

  // ---- helpers ----

  private buildWriteData(
    src: SoftwarePayload & {
      purchaseDate?: string | Date | null;
      expiryDate?: string | Date | null;
    },
  ) {
    const ownerType = src.ownerType ?? null;
    const ownerEmployee =
      ownerType === OwnerType.EMPLOYEE ? src.ownerEmployee?.trim() || null : null;
    const ownerSector = ownerType === OwnerType.SECTOR ? (src.ownerSector ?? null) : null;
    if (ownerType === OwnerType.EMPLOYEE && !ownerEmployee) {
      throw new BadRequestException(
        'Le nom de l’employé est requis lorsque le propriétaire est un employé.',
      );
    }
    if (ownerType === OwnerType.SECTOR && !ownerSector) {
      throw new BadRequestException(
        'Le secteur est requis lorsque le propriétaire est un secteur.',
      );
    }
    const rec = normalizeRecurrence(src.renewalInterval, src.renewalUnit);
    const purchase = src.purchaseDate ? toDateOnly(src.purchaseDate) : null;
    const expiry = src.expiryDate ? toDateOnly(src.expiryDate) : null;
    if (purchase && expiry && expiry < purchase) {
      throw new BadRequestException('La date d’échéance ne peut pas précéder la date d’achat.');
    }
    return {
      name: src.name.trim(),
      publisher: src.publisher.trim(),
      version: src.version?.trim() || null,
      // Null only on an update of a row that predates teams.
      teamId: src.teamId ?? null,
      category: src.category,
      licenseType: src.licenseType,
      seats: src.seats ?? null,
      licenseKey: src.licenseKey?.trim() || null,
      purchaseDate: purchase,
      expiryDate: expiry,
      renewalInterval: rec.interval,
      renewalUnit: rec.unit,
      autoRenew: src.autoRenew ?? false,
      priceCents: src.priceCents ?? 0,
      billingPeriod: src.billingPeriod ?? 'ONE_TIME',
      supplier: src.supplier?.trim() || null,
      prextraInvoice: src.prextraInvoice?.trim() || null,
      ownerType,
      ownerEmployee,
      ownerSector: ownerSector as Sector | null,
      notes: src.notes?.trim() || null,
    } satisfies Prisma.SoftwareAssetUncheckedCreateInput;
  }
}

function stripUndefined<T extends object>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k of Object.keys(obj) as Array<keyof T>) {
    if (obj[k] !== undefined) out[k] = obj[k];
  }
  return out;
}

function normalize(v: unknown): DiffValue {
  if (v === undefined || v === null) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
  return JSON.stringify(v);
}

function computeDiff(
  before: SoftwareAsset,
  after: Prisma.SoftwareAssetUncheckedCreateInput,
): Prisma.JsonObject {
  const out: Record<string, { from: DiffValue; to: DiffValue }> = {};
  for (const f of DIFF_FIELDS) {
    const a = normalize(before[f]);
    const b = normalize((after as Record<string, unknown>)[f]);
    if (a !== b) out[f] = { from: a, to: b };
  }
  return out;
}

function isoDate(d: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : '';
}

function csvCell(v: string): string {
  if (/[;"\r\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}
