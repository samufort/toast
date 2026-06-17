import { Controller, Get } from '@nestjs/common';
import { CurrentUser } from './current-user.decorator';
import { AuthUser } from './permissions';

@Controller('auth')
export class AuthController {
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return user;
  }
}
