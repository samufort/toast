import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';

import { UsersModule } from '../users';
import { JwtStrategy } from './infrastructure/jwt.strategy';
import { AuthController } from './ui/http/auth.controller';
import { JwtAuthGuard } from './ui/http/jwt-auth.guard';
import { PermissionsGuard } from './ui/http/permissions.guard';

@Module({
  imports: [PassportModule, UsersModule],
  controllers: [AuthController],
  providers: [
    JwtStrategy,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AuthModule {}
