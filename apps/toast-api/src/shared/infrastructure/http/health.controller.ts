import { Controller, Get } from '@nestjs/common';
import { Public } from '../../ui/http/public.decorator';
import { HealthService, HealthStatus } from './health.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  check(): Promise<HealthStatus> {
    return this.health.check();
  }
}
