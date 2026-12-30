import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from '../../../shared/ui/http/current-user.decorator';
import type { AuthUser } from '@abritek/toast-shared';

@Controller('auth')
export class AuthController {
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
