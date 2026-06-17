import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssetHistoryAction,
  AssetType,
  CameraUsage,
  OwnerType,
  PhysicalAsset,
  Prisma,
  Sector,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/permissions';
import { CreateAssetDto } from './dto/create-asset.dto';
import { ListAssetsDto } from './dto/list-assets.dto';
import { UpdateAssetDto } from './dto/update-asset.dto';

type AssetWriteSource = {
  identifier: string;
  type: AssetType;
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
  monitorTouch?: boolean | null;
  phoneFactory?: boolean | null;
  cameraUsage?: CameraUsage | null;
  securityDoor?: number | null;
};

/**
 * Content fields that participate in the diff. `id`, `createdAt`, `updatedAt`,
 * `createdById`, and `active` are intentionally excluded — `active` flips have
 * their own DEACTIVATED/REACTIVATED actions.
 */
const DIFF_FIELDS = [
  'identifier',
  'type',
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
  'monitorTouch',
  'phoneFactory',
  'cameraUsage',
  'securityDoor',
] as const satisfies readonly (keyof PhysicalAsset)[];

@Injectable()
export class AssetsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(filters: ListAssetsDto) {
    const where: Prisma.PhysicalAssetWhereInput = {};
    if (filters.type) where.type = filters.type;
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
    if (!asset) throw new NotFoundException(`Asset ${id} not found`);
    return asset;
  }

  async getHistory(id: string) {
    await this.get(id);
    return this.prisma.assetHistory.findMany({
      where: { assetId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, email: true, displayName: true } },
      },
    });
  }

  async create(dto: CreateAssetDto, actor: AuthUser): Promise<PhysicalAsset> {
    this.validateOwner(dto.ownerType, dto.ownerEmployee, dto.ownerSector);
    const data = this.buildWriteData(dto);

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
    };

    this.validateOwner(
      merged.ownerType,
      merged.ownerEmployee,
      merged.ownerSector,
    );
    const data = this.buildWriteData(merged);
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

  private buildWriteData(
    src: AssetWriteSource,
  ): Prisma.PhysicalAssetUncheckedCreateInput {
    return {
      identifier: src.identifier,
      type: src.type,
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
      monitorTouch:
        src.type === AssetType.MONITOR ? (src.monitorTouch ?? null) : null,
      phoneFactory:
        src.type === AssetType.PHONE ? (src.phoneFactory ?? null) : null,
      cameraUsage:
        src.type === AssetType.CAMERA ? (src.cameraUsage ?? null) : null,
      securityDoor:
        src.type === AssetType.SECURITY_MODULE ? (src.securityDoor ?? null) : null,
    };
  }

  private validateOwner(
    ownerType: OwnerType,
    ownerEmployee?: string | null,
    ownerSector?: Sector | null,
  ): void {
    if (ownerType === OwnerType.EMPLOYEE && !ownerEmployee) {
      throw new BadRequestException(
        'ownerEmployee is required when ownerType=EMPLOYEE',
      );
    }
    if (ownerType === OwnerType.SECTOR && !ownerSector) {
      throw new BadRequestException(
        'ownerSector is required when ownerType=SECTOR',
      );
    }
  }

  private translateError(e: unknown, identifier: string): never {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      throw new ConflictException(
        `Identifier "${identifier}" already exists`,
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
  return out;
}
