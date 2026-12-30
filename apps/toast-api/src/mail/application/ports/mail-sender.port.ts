export type Mail = {
  to: string;
  replyTo?: string;
  subject: string;
  /** Plain text: user input goes in as is, with nothing to escape. */
  text: string;
};

/** NOT_CONFIGURED = AZURE_CLIENT_SECRET or MAIL_SENDER is missing. */
export type MailResult = 'SENT' | 'FAILED' | 'NOT_CONFIGURED';

/**
 * `send` never throws: mail is a side effect that must not undo what triggered
 * it, so the caller gets the outcome and decides what to tell the user.
 */
export interface MailSender {
  send(mail: Mail): Promise<MailResult>;
}

export const MailSender = Symbol('MailSender');
