import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssetFieldKind,
  AssetHistoryAction,
  AssetTypeFieldDef,
  OwnerType,
  PhysicalAsset,
  Prisma,
  Sector,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OWNER_TYPE_LABEL, SECTOR_LABEL } from './csv-labels';
import type { AuthUser } from '../auth/permissions';
import { TeamsService } from '../teams/teams.service';
import { CreateAssetDto } from './dto/create-asset.dto';
import { ListAssetsDto } from './dto/list-assets.dto';
import { UpdateAssetDto } from './dto/update-asset.dto';

type CustomFieldValue = string | number | boolean | null;
type CustomFields = Record<string, CustomFieldValue>;

type AssetWriteSource = {
  identifier: string;
  typeId: string;
  teamId?: string | null;
  brand: string;
  model: string;
  purchaseDate: Date | string;
  supplier: string;
  priceCents: number;
  ownerType: OwnerType;
  ownerEmployee?: string | null;
  ownerSector?: Sector | null;
  warrantyEndDate?: Date | string | null;
  prextraInvoice?: string | null;
  serialNumber?: string | null;
  label?: string | null;
  customFields?: CustomFields | null;
};

/**
 * Built-in content fields that participate in the diff. Custom fields are
 * diffed separately by iterating PhysicalAsset.customFields key by key.
 */
const DIFF_FIELDS = [
  'identifier',
  'typeId',
  'teamId',
  'brand',
  'model',
  'purchaseDate',
  'supplier',
  'priceCents',
  'ownerType',
  'ownerEmployee',
  'ownerSector',
  'warrantyEndDate',
  'prextraInvoice',
  'serialNumber',
  'label',
] as const satisfies readonly (keyof PhysicalAsset)[];

@Injectable()
export class AssetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly teams: TeamsService,
  ) {}

  private buildWhere(filters: ListAssetsDto): Prisma.PhysicalAssetWhereInput {
    const where: Prisma.PhysicalAssetWhereInput = {};
    if (filters.typeId) where.typeId = filters.typeId;
    if (filters.withoutTeam) where.teamId = null;
    else if (filters.teamId) where.teamId = filters.teamId;
    if (filters.active !== undefined) where.active = filters.active;
    if (filters.ownerType) where.ownerType = filters.ownerType;
    if (filters.sector) where.ownerSector = filters.sector;
    if (filters.search) {
      const s = filters.search;
      where.OR = [
        { identifier: { contains: s, mode: 'insensitive' } },
        { brand: { contains: s, mode: 'insensitive' } },
        { model: { contains: s, mode: 'insensitive' } },
        { serialNumber: { contains: s, mode: 'insensitive' } },
        { label: { contains: s, mode: 'insensitive' } },
        { ownerEmployee: { contains: s, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  /**
   * CSV of every asset matching the list filters (no pagination). Tuned for
   * Excel in fr-CA: UTF-8 BOM, `;` delimiter, decimal comma, ISO dates.
   * Custom fields become one column per field def, prefixed with the type
   * label, so mixed-type exports stay rectangular.
   */
  async exportCsv(filters: ListAssetsDto): Promise<string> {
    const where = this.buildWhere(filters);
    const [assets, types] = await Promise.all([
      this.prisma.physicalAsset.findMany({
        where,
        include: { team: { select: { name: true } } },
        orderBy: [{ active: 'desc' }, { identifier: 'asc' }],
      }),
      this.prisma.assetType.findMany({
        include: { fieldDefs: { orderBy: { order: 'asc' } } },
        orderBy: { order: 'asc' },
      }),
    ]);

    const typeById = new Map(types.map((t) => [t.id, t]));
    const usedTypeIds = new Set(assets.map((a) => a.typeId));
    const customCols = types
      .filter((t) => usedTypeIds.has(t.id))
      .flatMap((t) =>
        t.fieldDefs.map((d) => ({
          typeId: t.id,
          key: d.key,
          header: `${t.label} — ${d.label}`,
          kind: d.kind,
          options: (d.options as { value: string; label: string }[] | null) ?? [],
        })),
      );

    const header = [
      'Identifiant',
      'Type',
      'Équipe',
      'Marque',
      'Modèle',
      'Numéro de série',
      'Étiquette',
      'Date d’achat',
      'Fournisseur',
      'Prix (CAD)',
      'Type de propriétaire',
      'Propriétaire',
      'Fin de garantie',
      'Facture Prextra',
      'Actif',
      'Créé le',
      ...customCols.map((c) => c.header),
    ];

    const rows = assets.map((a) => {
      const cf = (a.customFields as Record<string, unknown> | null) ?? {};
      const owner =
        a.ownerType === 'SECTOR'
          ? a.ownerSector
            ? SECTOR_LABEL[a.ownerSector]
            : ''
          : a.ownerEmployee ?? '';
      return [
        a.identifier,
        typeById.get(a.typeId)?.label ?? a.typeId,
        a.team?.name ?? '',
        a.brand,
        a.model,
        a.serialNumber ?? '',
        a.label ?? '',
        isoDate(a.purchaseDate),
        a.supplier,
        (a.priceCents / 100).toFixed(2).replace('.', ','),
        OWNER_TYPE_LABEL[a.ownerType],
        owner,
        isoDate(a.warrantyEndDate),
        a.prextraInvoice ?? '',
        a.active ? 'Oui' : 'Non',
        isoDate(a.createdAt),
        ...customCols.map((c) => {
          if (c.typeId !== a.typeId) return '';
          const v = cf[c.key];
          if (v === null || v === undefined) return '';
          if (c.kind === 'BOOLEAN') return v ? 'Oui' : 'Non';
          if (c.kind === 'SELECT') return c.options.find((o) => o.value === v)?.label ?? String(v);
          if (c.kind === 'NUMBER' && typeof v === 'number') return String(v).replace('.', ',');
          return String(v);
        }),
      ];
    });

    const BOM = '\ufeff';
    return BOM + [header, ...rows].map((r) => r.map(csvCell).join(';')).join('\r\n') + '\r\n';
  }

  async list(filters: ListAssetsDto) {
    const where = this.buildWhere(filters);

    const page = filters.page ?? 1;
    const pageSize = filters.pageSize ?? 25;
    const skip = (page - 1) * pageSize;

    const [items, total] = await Promise.all([
      this.prisma.physicalAsset.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: [{ active: 'desc' }, { updatedAt: 'desc' }],
      }),
      this.prisma.physicalAsset.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  async get(id: string): Promise<PhysicalAsset> {
    const asset = await this.prisma.physicalAsset.findUnique({ where: { id } });
    if (!asset) throw new NotFoundException(`Actif ${id} introuvable.`);
    return asset;
  }

  async getHistory(id: string) {
    await this.get(id);
    return this.prisma.assetHistory.findMany({
      where: { assetId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, email: true, displayName: true } },
        task: { select: { id: true, name: true, teamId: true } },
      },
    });
  }

  async create(dto: CreateAssetDto, actor: AuthUser): Promise<PhysicalAsset> {
    this.validateOwner(dto.ownerType, dto.ownerEmployee, dto.ownerSector);
    await this.assertTypeExists(dto.typeId);
    await this.teams.assertExists(dto.teamId);
    const defs = await this.loadFieldDefs(dto.typeId);
    const customFields = this.validateCustomFields(defs, dto.customFields ?? {});
    const data = this.buildWriteData({ ...dto, customFields });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const asset = await tx.physicalAsset.create({
          data: { ...data, createdById: actor.id },
        });
        await tx.assetHistory.create({
          data: {
            assetId: asset.id,
            actorId: actor.id,
            action: AssetHistoryAction.CREATED,
            changes: {},
          },
        });
        return asset;
      });
    } catch (e) {
      this.translateError(e, dto.identifier);
    }
  }

  async update(
    id: string,
    dto: UpdateAssetDto,
    actor: AuthUser,
  ): Promise<PhysicalAsset> {
    const existing = await this.get(id);
    const merged: AssetWriteSource = {
      ...existing,
      ...stripUndefined(dto),
      customFields:
        dto.customFields !== undefined
          ? dto.customFields
          : (existing.customFields as CustomFields),
    };

    this.validateOwner(
      merged.ownerType,
      merged.ownerEmployee,
      merged.ownerSector,
    );
    if (merged.typeId !== existing.typeId) {
      await this.assertTypeExists(merged.typeId);
    }
    if (dto.teamId && dto.teamId !== existing.teamId) {
      await this.teams.assertExists(dto.teamId);
    }
    const defs = await this.loadFieldDefs(merged.typeId);
    const customFields = this.validateCustomFields(defs, merged.customFields ?? {});
    const data = this.buildWriteData({ ...merged, customFields });
    const diff = computeDiff(existing, data);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.physicalAsset.update({ where: { id }, data });
        if (Object.keys(diff).length > 0) {
          await tx.assetHistory.create({
            data: {
              assetId: id,
              actorId: actor.id,
              action: AssetHistoryAction.UPDATED,
              changes: diff,
            },
          });
        }
        return updated;
      });
    } catch (e) {
      this.translateError(e, merged.identifier);
    }
  }

  async deactivate(id: string, actor: AuthUser): Promise<PhysicalAsset> {
    const existing = await this.get(id);
    if (!existing.active) return existing;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.physicalAsset.update({
        where: { id },
        data: { active: false },
      });
      await tx.assetHistory.create({
        data: {
          assetId: id,
          actorId: actor.id,
          action: AssetHistoryAction.DEACTIVATED,
          changes: {},
        },
      });
      return updated;
    });
  }

  async reactivate(id: string, actor: AuthUser): Promise<PhysicalAsset> {
    const existing = await this.get(id);
    if (existing.active) return existing;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.physicalAsset.update({
        where: { id },
        data: { active: true },
      });
      await tx.assetHistory.create({
        data: {
          assetId: id,
          actorId: actor.id,
          action: AssetHistoryAction.REACTIVATED,
          changes: {},
        },
      });
      return updated;
    });
  }

  private async assertTypeExists(typeId: string): Promise<void> {
    const found = await this.prisma.assetType.findUnique({ where: { id: typeId } });
    if (!found) {
      throw new BadRequestException(`Type d’actif ${typeId} introuvable.`);
    }
  }

  private loadFieldDefs(typeId: string): Promise<AssetTypeFieldDef[]> {
    return this.prisma.assetTypeFieldDef.findMany({
      where: { assetTypeId: typeId },
      orderBy: [{ order: 'asc' }, { key: 'asc' }],
    });
  }

  private validateCustomFields(
    defs: AssetTypeFieldDef[],
    raw: CustomFields,
  ): CustomFields {
    // Keys not in `defs` (e.g. left over from a prior type) are dropped —
    // matches the old "auto-null when type doesn't match" behavior.
    const out: CustomFields = {};
    for (const def of defs) {
      const value = raw[def.key];
      if (value === undefined || value === null || value === '') {
        if (def.required) {
          throw new BadRequestException(`Le champ « ${def.label} » est requis.`);
        }
        out[def.key] = null;
        continue;
      }
      out[def.key] = coerceValue(def, value);
    }
    return out;
  }

  private buildWriteData(
    src: AssetWriteSource & { customFields: CustomFields },
  ): Prisma.PhysicalAssetUncheckedCreateInput {
    return {
      identifier: src.identifier,
      typeId: src.typeId,
      teamId: src.teamId ?? null,
      brand: src.brand,
      model: src.model,
      purchaseDate: new Date(src.purchaseDate),
      supplier: src.supplier,
      priceCents: src.priceCents,
      ownerType: src.ownerType,
      ownerEmployee:
        src.ownerType === OwnerType.EMPLOYEE ? (src.ownerEmployee ?? null) : null,
      ownerSector:
        src.ownerType === OwnerType.SECTOR ? (src.ownerSector ?? null) : null,
      warrantyEndDate: src.warrantyEndDate ? new Date(src.warrantyEndDate) : null,
      prextraInvoice: src.prextraInvoice ?? null,
      serialNumber: src.serialNumber ?? null,
      label: src.label ?? null,
      customFields: src.customFields as Prisma.InputJsonValue,
    };
  }

  private validateOwner(
    ownerType: OwnerType,
    ownerEmployee?: string | null,
    ownerSector?: Sector | null,
  ): void {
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
  }

  private translateError(e: unknown, identifier: string): never {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      throw new ConflictException(
        `L’identifiant « ${identifier} » existe déjà.`,
      );
    }
    throw e as Error;
  }
}

function stripUndefined<T extends object>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k of Object.keys(obj) as Array<keyof T>) {
    if (obj[k] !== undefined) out[k] = obj[k];
  }
  return out;
}

function coerceValue(def: AssetTypeFieldDef, value: unknown): CustomFieldValue {
  switch (def.kind) {
    case AssetFieldKind.TEXT: {
      if (typeof value !== 'string') {
        throw new BadRequestException(`« ${def.label} » doit être une chaîne.`);
      }
      const trimmed = value.trim();
      return trimmed.length === 0 ? null : trimmed;
    }
    case AssetFieldKind.NUMBER: {
      const num = typeof value === 'number' ? value : Number(value);
      if (!Number.isFinite(num)) {
        throw new BadRequestException(`« ${def.label} » doit être un nombre.`);
      }
      return num;
    }
    case AssetFieldKind.BOOLEAN: {
      if (typeof value !== 'boolean') {
        throw new BadRequestException(`« ${def.label} » doit être un booléen.`);
      }
      return value;
    }
    case AssetFieldKind.SELECT: {
      if (typeof value !== 'string') {
        throw new BadRequestException(`« ${def.label} » doit être une chaîne.`);
      }
      const opts = (def.options as { value: string }[] | null) ?? [];
      if (!opts.some((o) => o.value === value)) {
        throw new BadRequestException(
          `« ${value} » n’est pas une valeur valide pour « ${def.label} ».`,
        );
      }
      return value;
    }
    default:
      throw new BadRequestException(`Type de champ inconnu pour « ${def.label} ».`);
  }
}

type DiffValue = string | number | boolean | null;

function normalize(v: unknown): DiffValue {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v;
  return null;
}

function computeDiff(
  before: PhysicalAsset,
  after: Prisma.PhysicalAssetUncheckedCreateInput,
): Prisma.JsonObject {
  const out: Record<string, { from: DiffValue; to: DiffValue }> = {};
  for (const f of DIFF_FIELDS) {
    const a = normalize(before[f]);
    const b = normalize(after[f]);
    if (a !== b) {
      out[f] = { from: a, to: b };
    }
  }

  const beforeCF = (before.customFields as CustomFields | null) ?? {};
  const afterCF = (after.customFields as CustomFields | null) ?? {};
  const keys = new Set([...Object.keys(beforeCF), ...Object.keys(afterCF)]);
  for (const key of keys) {
    const a = normalize(beforeCF[key] ?? null);
    const b = normalize(afterCF[key] ?? null);
    if (a !== b) out[key] = { from: a, to: b };
  }

  return out;
}

function isoDate(d: Date | null): string {
  return d ? d.toISOString().slice(0, 10) : '';
}

/** Quote when needed; double embedded quotes. */
function csvCell(v: string): string {
  if (/[;"\r\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}
