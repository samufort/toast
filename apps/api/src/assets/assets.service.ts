import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssetType,
  CameraUsage,
  OwnerType,
  PhysicalAsset,
  Prisma,
  Sector,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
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

  async create(dto: CreateAssetDto): Promise<PhysicalAsset> {
    this.validateOwner(dto.ownerType, dto.ownerEmployee, dto.ownerSector);
    const data = this.buildWriteData(dto);
    try {
      return await this.prisma.physicalAsset.create({ data });
    } catch (e) {
      this.translateError(e, dto.identifier);
    }
  }

  async update(id: string, dto: UpdateAssetDto): Promise<PhysicalAsset> {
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

    try {
      return await this.prisma.physicalAsset.update({ where: { id }, data });
    } catch (e) {
      this.translateError(e, merged.identifier);
    }
  }

  async deactivate(id: string): Promise<PhysicalAsset> {
    await this.get(id);
    return this.prisma.physicalAsset.update({
      where: { id },
      data: { active: false },
    });
  }

  async reactivate(id: string): Promise<PhysicalAsset> {
    await this.get(id);
    return this.prisma.physicalAsset.update({
      where: { id },
      data: { active: true },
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
