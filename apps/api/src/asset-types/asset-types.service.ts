import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AssetType, AssetTypeFieldDef, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssetTypeDto } from './dto/create-asset-type.dto';
import { CreateFieldDefDto } from './dto/create-field-def.dto';
import { UpdateAssetTypeDto } from './dto/update-asset-type.dto';
import { UpdateFieldDefDto } from './dto/update-field-def.dto';
import { assertValidKey, normalizeOptions, slugifyKey } from './field-defs.shared';

@Injectable()
export class AssetTypesService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Asset types ----

  listTypes(): Promise<AssetType[]> {
    return this.prisma.assetType.findMany({
      orderBy: [{ order: 'asc' }, { label: 'asc' }],
    });
  }

  async createType(dto: CreateAssetTypeDto): Promise<AssetType> {
    const label = dto.label.trim();
    const key = await this.uniqueKeyFor(label);
    return this.prisma.assetType.create({
      data: {
        key,
        label,
        order: dto.order ?? 0,
      },
    });
  }

  async updateType(id: string, dto: UpdateAssetTypeDto): Promise<AssetType> {
    await this.getType(id);
    return this.prisma.assetType.update({
      where: { id },
      data: {
        label: dto.label?.trim() ?? undefined,
        order: dto.order ?? undefined,
      },
    });
  }

  async deleteType(id: string): Promise<{ id: string }> {
    await this.getType(id);
    const inUse = await this.prisma.physicalAsset.count({ where: { typeId: id } });
    if (inUse > 0) {
      throw new ConflictException(
        `${inUse} ${inUse === 1 ? 'actif utilise' : 'actifs utilisent'} ce type. ` +
          'Réassignez-les ou désactivez-les avant de supprimer le type.',
      );
    }
    await this.prisma.assetType.delete({ where: { id } });
    return { id };
  }

  // ---- Field defs ----

  listFields(assetTypeId: string): Promise<AssetTypeFieldDef[]> {
    return this.prisma.assetTypeFieldDef.findMany({
      where: { assetTypeId },
      orderBy: [{ order: 'asc' }, { key: 'asc' }],
    });
  }

  async createField(dto: CreateFieldDefDto): Promise<AssetTypeFieldDef> {
    await this.getType(dto.assetTypeId);
    assertValidKey(dto.key);
    const options = normalizeOptions(dto.kind, dto.options);
    try {
      return await this.prisma.assetTypeFieldDef.create({
        data: {
          assetTypeId: dto.assetTypeId,
          key: dto.key,
          label: dto.label.trim(),
          kind: dto.kind,
          required: dto.required ?? false,
          options,
          order: dto.order ?? 0,
        },
      });
    } catch (e) {
      this.translateFieldError(e, dto.key);
    }
  }

  async updateField(id: string, dto: UpdateFieldDefDto): Promise<AssetTypeFieldDef> {
    const existing = await this.getField(id);
    const kind = dto.kind ?? existing.kind;
    const options =
      dto.options !== undefined
        ? normalizeOptions(kind, dto.options)
        : kind === existing.kind
          ? undefined
          : normalizeOptions(kind, existing.options);

    return this.prisma.assetTypeFieldDef.update({
      where: { id },
      data: {
        label: dto.label?.trim() ?? undefined,
        kind: dto.kind ?? undefined,
        required: dto.required ?? undefined,
        options: options as Prisma.InputJsonValue | undefined,
        order: dto.order ?? undefined,
      },
    });
  }

  async removeField(id: string): Promise<{ id: string }> {
    await this.getField(id);
    await this.prisma.assetTypeFieldDef.delete({ where: { id } });
    return { id };
  }

  // ---- Helpers ----

  private async getType(id: string): Promise<AssetType> {
    const found = await this.prisma.assetType.findUnique({ where: { id } });
    if (!found) throw new NotFoundException(`Type d’actif ${id} introuvable.`);
    return found;
  }

  private async getField(id: string): Promise<AssetTypeFieldDef> {
    const found = await this.prisma.assetTypeFieldDef.findUnique({ where: { id } });
    if (!found) throw new NotFoundException(`Définition de champ ${id} introuvable.`);
    return found;
  }

  /** Slug the label, then append a numeric suffix if the slug collides. */
  private async uniqueKeyFor(label: string): Promise<string> {
    const base = slugifyKey(label);
    if (!base) {
      throw new BadRequestException('L’étiquette doit contenir au moins une lettre.');
    }
    let candidate = base;
    let n = 1;
    // Inexpensive: collisions are extremely rare with descriptive labels.
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const existing = await this.prisma.assetType.findUnique({
        where: { key: candidate },
      });
      if (!existing) return candidate;
      n += 1;
      candidate = `${base}_${n}`;
    }
  }

  private translateFieldError(e: unknown, key: string): never {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      throw new ConflictException(
        `Une définition avec la clé « ${key} » existe déjà pour ce type d’actif.`,
      );
    }
    throw e as Error;
  }
}
