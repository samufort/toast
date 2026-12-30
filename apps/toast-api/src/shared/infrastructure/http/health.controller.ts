import { Controller, Get } from '@nestjs/common';
import { Public } from '../../ui/http/public.decorator';
import type { HealthResponse } from '@abritek/toast-shared';
import { HealthService } from './health.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  check(): Promise<HealthResponse> {
    return this.health.check();
  }
}
