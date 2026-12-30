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
import type { AuthUser } from '../auth/permissions';
import { CurrentUser } from '../auth/current-user.decorator';
import { AdminGuard } from '../auth/admin.guard';
import { CreateTeamDto } from './dto/create-team.dto';
import { TeamsService } from './teams.service';
import { UpdateTeamDto } from './dto/update-team.dto';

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
  create(@Body() dto: CreateTeamDto) {
    return this.teams.create(dto);
  }

  /** Admins edit everything; the team's manager, its members only (checked in the service). */
  @Patch(':id')
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTeamDto,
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
