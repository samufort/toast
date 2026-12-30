import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service';
import type { AuthUser } from '@abritek/toast-shared';
import { CreateUserBody } from '../ui/http/create-user.body';
import { UpdateUserBody } from '../ui/http/update-user.body';

type AdmitInput = {
  azureOid: string;
  email: string;
  displayName: string | null;
};

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async findOrAdmit(input: AdmitInput): Promise<AuthUser> {
    const email = input.email.toLowerCase();
    const byOid = await this.prisma.user.findUnique({ where: { azureOid: input.azureOid } });
    if (byOid) {
      const updated = await this.prisma.user.update({
        where: { id: byOid.id },
        data: {
          lastLoginAt: new Date(),
          displayName: input.displayName ?? byOid.displayName,
        },
      });
      return toAuthUser(updated);
    }

    const byEmail = await this.prisma.user.findUnique({ where: { email } });
    if (byEmail) {
      const updated = await this.prisma.user.update({
        where: { id: byEmail.id },
        data: {
          azureOid: input.azureOid,
          displayName: input.displayName ?? byEmail.displayName,
          lastLoginAt: new Date(),
        },
      });
      return toAuthUser(updated);
    }

    if (this.isBootstrapAdmin(email)) {
      const created = await this.prisma.user.create({
        data: {
          email,
          azureOid: input.azureOid,
          displayName: input.displayName,
          isAdmin: true,
          lastLoginAt: new Date(),
        },
      });
      return toAuthUser(created);
    }

    throw new ForbiddenException('Accès non autorisé. Contactez un administrateur.');
  }

  list() {
    return this.prisma.user.findMany({ orderBy: [{ isAdmin: 'desc' }, { email: 'asc' }] });
  }

  async create(dto: CreateUserBody): Promise<User> {
    const email = dto.email.toLowerCase();
    try {
      return await this.prisma.user.create({
        data: {
          email,
          displayName: dto.displayName ?? null,
          isAdmin: dto.isAdmin ?? false,
          permissions: dto.permissions ?? [],
        },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Un utilisateur avec ce courriel existe déjà.');
      }
      throw e;
    }
  }

  async update(id: string, dto: UpdateUserBody, requester: AuthUser): Promise<User> {
    if (id === requester.id && dto.isAdmin === false) {
      throw new BadRequestException(
        'Vous ne pouvez pas retirer votre propre statut d’administrateur.',
      );
    }
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          displayName: dto.displayName ?? undefined,
          isAdmin: dto.isAdmin ?? undefined,
          permissions: dto.permissions ?? undefined,
        },
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('Utilisateur introuvable.');
      }
      throw e;
    }
  }

  async remove(id: string, requester: AuthUser): Promise<{ id: string }> {
    if (id === requester.id) {
      throw new BadRequestException('Vous ne pouvez pas vous supprimer vous-même.');
    }
    try {
      await this.prisma.user.delete({ where: { id } });
      return { id };
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025') {
        throw new NotFoundException('Utilisateur introuvable.');
      }
      throw e;
    }
  }

  private isBootstrapAdmin(email: string): boolean {
    const raw = this.config.get<string>('BOOTSTRAP_ADMIN_EMAILS') ?? '';
    return raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
      .includes(email);
  }
}

function toAuthUser(u: User): AuthUser {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    isAdmin: u.isAdmin,
    permissions: u.permissions,
  };
}
