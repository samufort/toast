import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { SoftwareService } from '../../application/software.service';

/**
 * Rolls auto-renewing licences forward. Runs at 03:10 every night and once at
 * startup, so a server that was down over an expiry still catches up. The job
 * is idempotent (see SoftwareService.rollAutoRenewals).
 */
@Injectable()
export class RenewalCron implements OnApplicationBootstrap {
  private readonly log = new Logger(RenewalCron.name);
  constructor(private readonly software: SoftwareService) {}

  onApplicationBootstrap() {
    void this.run('démarrage');
  }

  @Cron('10 3 * * *', { name: 'software-auto-renew', timeZone: 'America/Toronto' })
  nightly() {
    return this.run('nuit');
  }

  private async run(trigger: string) {
    try {
      const n = await this.software.rollAutoRenewals();
      if (n > 0) this.log.log(`${n} licence(s) renouvelée(s) automatiquement (${trigger}).`);
    } catch (e) {
      this.log.error(
        `Échec du renouvellement automatique (${trigger})`,
        e instanceof Error ? e.stack : String(e),
      );
    }
  }
}
