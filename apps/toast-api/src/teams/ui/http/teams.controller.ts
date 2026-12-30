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
import { CreateTeamBody } from './create-team.body';
import { TeamsService } from '../../application/teams.service';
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

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateTeamBody,
  ) {
    return this.teams.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(200)
  @UseGuards(AdminGuard)
  remove(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.teams.remove(id);
  }
}
