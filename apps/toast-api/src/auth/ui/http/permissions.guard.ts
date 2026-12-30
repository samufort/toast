import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Permission } from '@prisma/client';
import { PERMISSIONS_KEY } from '../../../shared/ui/http/permissions.decorator';
import { type AuthUser, hasPermission } from '@abritek/toast-shared';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = req.user;
    if (!user) throw new ForbiddenException('Authentification requise.');

    const ok = required.every((p) => hasPermission(user, p));
    if (!ok) throw new ForbiddenException('Permission insuffisante.');
    return true;
  }
}
