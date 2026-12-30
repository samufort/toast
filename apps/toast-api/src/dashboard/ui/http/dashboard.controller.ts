import { Controller, Get, Query } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

import type { AuthUser } from '@abritek/toast-shared';

import { CurrentUser } from '../../../shared/ui/http/current-user.decorator';
import { DashboardService } from '../../application/dashboard.service';

class DashboardQuery {
  /** Trend window in months (3–24). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(3)
  @Max(24)
  months?: number;
}

/** Any authenticated user; the service decides which sections they get. */
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly svc: DashboardService) {}

  @Get()
  get(@Query() q: DashboardQuery, @CurrentUser() actor: AuthUser) {
    return this.svc.build(actor, q.months ?? 12);
  }
}
