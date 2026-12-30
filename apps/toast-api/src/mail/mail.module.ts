import { Module } from '@nestjs/common';

import { MailSender } from './application/ports/mail-sender.port';
import { MicrosoftGraphMailSender } from './infrastructure/mail.microsoft-graph.sender';

@Module({
  providers: [{ provide: MailSender, useClass: MicrosoftGraphMailSender }],
  exports: [MailSender],
})
export class MailModule {}
