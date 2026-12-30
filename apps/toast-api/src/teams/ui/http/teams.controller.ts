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

import type { AuthUser } from '@abritek/toast-shared';

import { AdminGuard } from '../../../shared/ui/http/admin.guard';
import { CurrentUser } from '../../../shared/ui/http/current-user.decorator';
import { TeamsService } from '../../application/teams.service';
import { CreateTeamBody } from './create-team.body';
import { UpdateTeamBody } from './update-team.body';

@Controller('teams')
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  /** Any authenticated user can list teams to populate dropdowns. */
  @Get()
  list() {
    return this.teams.list();
  }

  @Post()
  @UseGuards(AdminGuard)
  create(@Body() dto: CreateTeamBody) {
    return this.teams.create(dto);
  }

  /** Admins edit everything; the team's manager, its members only (checked in the service). */
  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTeamBody,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.teams.update(id, dto, actor);
  }

  @Delete(':id')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  remove(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.teams.remove(id);
  }
}
