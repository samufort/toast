import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Team } from '@prisma/client';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service';
import { CreateTeamBody } from '../ui/http/create-team.body';
import { UpdateTeamBody } from '../ui/http/update-team.body';

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<Team[]> {
    return this.prisma.team.findMany({ orderBy: { name: 'asc' } });
  }

  async create(dto: CreateTeamBody): Promise<Team> {
    try {
      return await this.prisma.team.create({
        data: { name: dto.name.trim() },
      });
    } catch (e) {
      this.translate(e, dto.name);
    }
  }

  async update(id: string, dto: UpdateTeamBody): Promise<Team> {
    await this.get(id);
    try {
      return await this.prisma.team.update({
        where: { id },
        data: { name: dto.name?.trim() ?? undefined },
      });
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
          'Cette équipe est référencée par des modèles de tâches ou des tâches actives. ' +
            'Retirez ces références avant de la supprimer.',
        );
      }
      throw e as Error;
    }
  }

  private async get(id: string): Promise<Team> {
    const found = await this.prisma.team.findUnique({ where: { id } });
    if (!found) throw new NotFoundException(`Équipe ${id} introuvable.`);
    return found;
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
