import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { passportJwtSecret } from 'jwks-rsa';
import { ExtractJwt, Strategy } from 'passport-jwt';

import type { AuthUser } from '@abritek/toast-shared';

import { UsersService } from '../../users';

type AzurePayload = {
  oid?: string;
  sub?: string;
  preferred_username?: string;
  email?: string;
  upn?: string;
  name?: string;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    const tenantId = config.getOrThrow<string>('AZURE_TENANT_ID');
    const audience = config.getOrThrow<string>('AZURE_API_AUDIENCE');

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      audience,
      issuer: `https://login.microsoftonline.com/${tenantId}/v2.0`,
      algorithms: ['RS256'],
      secretOrKeyProvider: passportJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 10,
        jwksUri: `https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`,
      }),
    });
  }

  async validate(payload: AzurePayload): Promise<AuthUser> {
    const azureOid = payload.oid ?? payload.sub;
    const email = payload.preferred_username ?? payload.email ?? payload.upn;
    if (!azureOid || !email) {
      throw new UnauthorizedException('Jeton invalide.');
    }
    return this.users.findOrAdmit({
      azureOid,
      email: email.toLowerCase(),
      displayName: payload.name ?? null,
    });
  }
}
