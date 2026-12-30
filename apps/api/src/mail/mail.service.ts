import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type Mail = {
  to: string;
  replyTo?: string;
  subject: string;
  /** Plain text: user input goes in as is, with nothing to escape. */
  text: string;
};

/** NOT_CONFIGURED = AZURE_CLIENT_SECRET or MAIL_SENDER is missing. */
export type MailResult = 'SENT' | 'FAILED' | 'NOT_CONFIGURED';

const TIMEOUT_MS = 10_000;

/**
 * Sends mail through Microsoft Graph as the `MAIL_SENDER` mailbox, with the same
 * app registration as the sign-in (client credentials + `Mail.Send`). `send`
 * never throws: mail is a side effect that must not undo what triggered it, so
 * the caller gets the outcome and decides what to tell the user.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly tenantId?: string;
  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly sender?: string;

  constructor(config: ConfigService) {
    this.tenantId = config.get<string>('AZURE_TENANT_ID');
    this.clientId = config.get<string>('AZURE_CLIENT_ID');
    this.clientSecret = config.get<string>('AZURE_CLIENT_SECRET');
    this.sender = config.get<string>('MAIL_SENDER');
  }

  async send(mail: Mail): Promise<MailResult> {
    const { tenantId, clientId, clientSecret, sender } = this;
    if (!tenantId || !clientId || !clientSecret || !sender) {
      this.logger.warn('Mail not sent: AZURE_CLIENT_SECRET or MAIL_SENDER is not set.');
      return 'NOT_CONFIGURED';
    }
    try {
      const token = await this.fetchToken(tenantId, clientId, clientSecret);
      await this.post(
        `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(sender)}/sendMail`,
        { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        JSON.stringify({
          message: {
            subject: mail.subject,
            body: { contentType: 'Text', content: mail.text },
            toRecipients: [{ emailAddress: { address: mail.to } }],
            replyTo: mail.replyTo ? [{ emailAddress: { address: mail.replyTo } }] : [],
          },
        }),
      );
      return 'SENT';
    } catch (e) {
      this.logger.error(`Mail not sent: ${(e as Error).message}`);
      return 'FAILED';
    }
  }

  private async fetchToken(tenantId: string, clientId: string, secret: string): Promise<string> {
    const res = await this.post(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      { 'content-type': 'application/x-www-form-urlencoded' },
      new URLSearchParams({
        client_id: clientId,
        client_secret: secret,
        scope: 'https://graph.microsoft.com/.default',
        grant_type: 'client_credentials',
      }).toString(),
    );
    return ((await res.json()) as { access_token: string }).access_token;
  }

  private async post(url: string, headers: Record<string, string>, body: string) {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      // Microsoft's error body names the cause (expired secret, missing consent, unknown mailbox).
      throw new Error(`${new URL(url).host} ${res.status}: ${(await res.text()).slice(0, 500)}`);
    }
    return res;
  }
}
