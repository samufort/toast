import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AdminGuard } from '../../../shared/ui/http/admin.guard';
import { CurrentUser } from '../../../shared/ui/http/current-user.decorator';
import { UsersService } from '../../application/users.service';
import { CreateUserBody } from './create-user.body';
import { UpdateUserBody } from './update-user.body';
import type { AuthUser } from '@abritek/toast-shared';

@UseGuards(AdminGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Post()
  create(@Body() dto: CreateUserBody) {
    return this.users.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateUserBody,
    @CurrentUser() requester: AuthUser,
  ) {
    return this.users.update(id, dto, requester);
  }

  @Delete(':id')
  @HttpCode(200)
  remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() requester: AuthUser,
  ) {
    return this.users.remove(id, requester);
  }
}
