import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuthUser } from '../auth/permissions';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';

/**
 * Settings are readable by everyone: the calendar, the asset forms and the task
 * rights apply them. Members go out as bare ids, not as a staff directory.
 */
const TEAM_INCLUDE = {
  manager: { select: { id: true, email: true, displayName: true } },
  members: { select: { id: true } },
} satisfies Prisma.TeamInclude;

type TeamRow = Prisma.TeamGetPayload<{ include: typeof TEAM_INCLUDE }>;
export type TeamView = Omit<TeamRow, 'members'> & { memberIds: string[] };

function toView({ members, ...team }: TeamRow): TeamView {
  return { ...team, memberIds: members.map((m) => m.id) };
}

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<TeamView[]> {
    const teams = await this.prisma.team.findMany({
      orderBy: { name: 'asc' },
      include: TEAM_INCLUDE,
    });
    return teams.map(toView);
  }

  async create(dto: CreateTeamDto): Promise<TeamView> {
    try {
      return toView(
        await this.prisma.team.create({
          data: { name: dto.name.trim() },
          include: TEAM_INCLUDE,
        }),
      );
    } catch (e) {
      this.translate(e, dto.name);
    }
  }

  async update(id: string, dto: UpdateTeamDto, actor: AuthUser): Promise<TeamView> {
    const { managerId } = await this.get(id);
    if (!actor.isAdmin) {
      const { memberIds: _, ...settings } = dto;
      const membersOnly = Object.values(settings).every((v) => v === undefined);
      if (managerId !== actor.id || !membersOnly) {
        throw new ForbiddenException(
          'Seul un administrateur peut modifier l’équipe; son gestionnaire peut en gérer les membres.',
        );
      }
    }
    if (dto.managerId) await this.assertUsersExist([dto.managerId]);
    if (dto.memberIds) await this.assertUsersExist(dto.memberIds);
    try {
      return toView(
        await this.prisma.team.update({
          where: { id },
          data: {
            name: dto.name?.trim() ?? undefined,
            managerId: dto.managerId,
            members: dto.memberIds && { set: dto.memberIds.map((userId) => ({ id: userId })) },
            memberSelfAssign: dto.memberSelfAssign,
            showAssetInCalendar: dto.showAssetInCalendar,
            defaultOwnerType: dto.defaultOwnerType,
          },
          include: TEAM_INCLUDE,
        }),
      );
    } catch (e) {
      this.translate(e, dto.name ?? '');
    }
  }

  async remove(id: string): Promise<{ id: string }> {
    await this.get(id);
    try {
      await this.prisma.team.delete({ where: { id } });
      return { id };
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2003'
      ) {
        throw new ConflictException(
          'Cette équipe est référencée par des actifs, des tâches ou des modèles de tâches. ' +
            'Retirez ces références avant de la supprimer.',
        );
      }
      throw e as Error;
    }
  }

  /** For the asset services: a French 400 instead of a raw FK violation. */
  async assertExists(id: string): Promise<void> {
    const found = await this.prisma.team.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new BadRequestException(`Équipe ${id} introuvable.`);
  }

  private async get(id: string): Promise<{ managerId: string | null }> {
    const found = await this.prisma.team.findUnique({
      where: { id },
      select: { managerId: true },
    });
    if (!found) throw new NotFoundException(`Équipe ${id} introuvable.`);
    return found;
  }

  private async assertUsersExist(ids: string[]): Promise<void> {
    const found = await this.prisma.user.count({ where: { id: { in: ids } } });
    if (found !== ids.length) {
      throw new BadRequestException('Un des utilisateurs choisis n’existe plus. Actualisez la page.');
    }
  }

  private translate(e: unknown, name: string): never {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      throw new ConflictException(`Une équipe nommée « ${name} » existe déjà.`);
    }
    throw e as Error;
  }
}
