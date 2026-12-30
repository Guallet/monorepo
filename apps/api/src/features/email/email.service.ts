import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';
import { randomUUID } from 'node:crypto';
import Handlebars from 'handlebars';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AppConfig } from '../../configuration';
import { DEFAULT_LANGUAGE, type SupportedLanguage } from '../../utils/language';
import { EMAIL_TEXTS, type EmailTexts } from './locales';

/** What every email needs, whatever its template. */
interface EmailRecipient {
  to: string;
  /** Name for the greeting, if known. */
  userName?: string;
  /** Language to write in. English when unknown. */
  language?: SupportedLanguage | null;
}

interface SendEmailOptions {
  recipient: EmailRecipient;
  template: string;
  /** Picks the template's texts, which include the subject. */
  texts: (texts: EmailTexts['emails']) => { subject: string };
  // oxlint-disable-next-line typescript/no-explicit-any
  context?: Record<string, any>;
  attachments?: nodemailer.SendMailOptions['attachments'];
}

/** Better Auth's code types with their own texts. The rest verify an address. */
const OTP_TEXTS: Record<
  string,
  'auth-otp-sign-in' | 'auth-otp-reset-password' | undefined
> = {
  'sign-in': 'auth-otp-sign-in',
  'forget-password': 'auth-otp-reset-password',
};

/**
 * The name for the greeting, unless it could carry someone else's message.
 * Anyone can sign up with another person's address and a name of their choice,
 * and mail clients turn web and email addresses and phone numbers into links.
 */
const getGreetingName = (userName?: string): string | undefined => {
  const name = userName?.trim();
  if (!name || name.length > 60) return undefined;
  const isSuspicious =
    /\p{Cc}|[\u2028\u2029]|:\/\/|@|[^\s.][.。．｡]\p{L}{2}|(\d[\s().-]*){6}/u.test(
      name,
    );
  return isSuspicious ? undefined : name;
};

const getNumberFormatter = (language: EmailRecipient['language']) => {
  const formatter = new Intl.NumberFormat(language ?? DEFAULT_LANGUAGE);
  return (value: number) => formatter.format(value);
};

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter<SMTPTransport.SentMessageInfo> | null = null;
  private readonly templatesDir = path.join(__dirname, 'templates');
  private readonly handlebars = Handlebars.create();
  private readonly compiledTemplates: Map<string, Handlebars.TemplateDelegate> =
    new Map();
  private defaultFrom: string;

  constructor(private readonly configService: ConfigService<AppConfig>) {
    this.defaultFrom = this.configService.get('email', { infer: true })!.from;
  }

  onModuleInit() {
    this.initializeTransport();
    this.loadTemplates();
    this.defaultFrom = this.configService.get('email', { infer: true })!.from;
  }

  private initializeTransport() {
    const emailConfig = this.configService.get('email', { infer: true })!;
    if (!emailConfig.smtp?.host) {
      this.logger.warn(
        'SMTP not configured correctly. Email functionality will be disabled.',
      );
      this.transporter = null;
      return;
    }
    const smtpHost = emailConfig.smtp.host;
    const smtpPort = emailConfig.smtp.port;
    const smtpUser = emailConfig.smtp.user;
    const smtpPass = emailConfig.smtp.pass;
    const smtpSecure = emailConfig.smtp.secure;

    this.transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth:
        smtpUser && smtpPass
          ? {
              user: smtpUser,
              pass: smtpPass,
            }
          : undefined,
    });
    this.logger.log({
      message: 'SMTP transport configured (connection not yet verified)',
      ...this.getSmtpLogContext(),
    });
  }

  private getSmtpLogContext() {
    const smtp = this.configService.get('email', { infer: true })!.smtp;
    return {
      smtpHost: smtp.host,
      smtpPort: smtp.port,
      smtpSecure: smtp.secure,
      smtpAuthConfigured: Boolean(smtp.user && smtp.pass),
    };
  }

  private getErrorLogContext(error: unknown) {
    const details =
      error !== null && typeof error === 'object'
        ? (error as Record<string, unknown>)
        : {
            message: typeof error === 'string' ? error : 'Unknown email error',
          };
    const password = this.configService.get('email', { infer: true })!.smtp
      .pass;
    const fields: Record<string, string | number> = {};

    // Explicitly select diagnostics instead of serializing the transport,
    // credentials, or message content attached to an error.
    for (const field of [
      'name',
      'message',
      'code',
      'command',
      'responseCode',
      'response',
      'errno',
      'syscall',
    ]) {
      const value = details[field];
      if (typeof value === 'string') {
        fields[field] = password
          ? value.replaceAll(password, '[REDACTED]')
          : value;
      } else if (typeof value === 'number') {
        fields[field] = value;
      }
    }

    return fields;
  }

  /**
   * Load and compile all handlebars templates, and the partials they share
   */
  private loadTemplates(): void {
    if (!fs.existsSync(this.templatesDir)) {
      this.logger.warn(`Templates directory not found: ${this.templatesDir}`);
      return;
    }

    const partialsDir = path.join(this.templatesDir, 'partials');
    for (const partialFile of this.listTemplateFiles(partialsDir)) {
      this.handlebars.registerPartial(
        path.basename(partialFile, '.hbs'),
        fs.readFileSync(path.join(partialsDir, partialFile), 'utf-8'),
      );
    }

    const files = this.listTemplateFiles(this.templatesDir);
    for (const templateFile of files) {
      try {
        const templatePath = path.join(this.templatesDir, templateFile);
        const templateContent = fs.readFileSync(templatePath, 'utf-8');
        const templateName = templateFile.replace('.hbs', '');
        this.compiledTemplates.set(
          templateName,
          this.handlebars.compile(templateContent),
        );
      } catch (error) {
        this.logger.error(
          `Failed to load template ${templateFile}: ${String(error)}`,
        );
      }
    }
    this.logger.log(`Loaded ${this.compiledTemplates.size} email templates`);
  }

  private listTemplateFiles(directory: string): string[] {
    return fs.readdirSync(directory).filter((file) => file.endsWith('.hbs'));
  }

  /** A link into the webapp, when its URL is configured. */
  private getWebappUrl(pathname: string): string | null {
    const { webappUrl } = this.configService.get('email', { infer: true })!;
    return webappUrl ? `${webappUrl}${pathname}` : null;
  }

  /**
   * Render a template with the provided data
   */
  private renderTemplate(
    templateName: string,
    // oxlint-disable-next-line typescript/no-explicit-any
    data: Record<string, any>,
  ): string {
    const template = this.compiledTemplates.get(templateName);
    if (!template) {
      throw new Error(`Template ${templateName} not found`);
    }
    return template(data);
  }

  private async sendEmail(options: SendEmailOptions): Promise<void> {
    const { recipient, template, context, attachments } = options;
    const language = recipient.language ?? DEFAULT_LANGUAGE;
    const { common, emails } = EMAIL_TEXTS[language];
    const text = options.texts(emails);
    const logContext = {
      attemptId: randomUUID(),
      template,
      ...this.getSmtpLogContext(),
    };

    if (!this.transporter) {
      this.logger.warn({
        message: 'Email not sent - SMTP not configured',
        ...logContext,
      });
      return;
    }

    const startedAt = Date.now();
    let stage: 'render' | 'smtp' = 'render';
    this.logger.log({ message: 'Email send attempt started', ...logContext });

    try {
      const html = this.renderTemplate(template, {
        language,
        common,
        text,
        greeting: common.greeting(getGreetingName(recipient.userName)),
        year: new Date().getFullYear(),
        ...context,
      });
      stage = 'smtp';

      const result = await this.transporter.sendMail({
        from: this.defaultFrom,
        to: recipient.to,
        subject: text.subject,
        html,
        attachments,
      });

      this.logger.log({
        message: 'Email accepted by SMTP server',
        ...logContext,
        messageId: result.messageId,
        durationMs: Date.now() - startedAt,
      });
    } catch (error) {
      this.logger.error({
        message: 'Email send attempt failed',
        ...logContext,
        stage,
        durationMs: Date.now() - startedAt,
        error: this.getErrorLogContext(error),
      });
      // We don't throw here to avoid failing calling processes
    }
  }

  async sendImportCompletionEmail({
    processedCount,
    failedCount,
    ...recipient
  }: EmailRecipient & {
    processedCount: number;
    failedCount: number;
  }): Promise<void> {
    const format = getNumberFormatter(recipient.language);
    const hasImported = processedCount > 0 || failedCount === 0;
    await this.sendEmail({
      recipient,
      template: 'import-completion',
      texts: (emails) => ({
        ...emails['import-completion'],
        ...(failedCount > 0 ? emails['import-completion-with-errors'] : {}),
        ...(hasImported ? {} : emails['import-completion-empty']),
      }),
      context: {
        totalCount: format(processedCount + failedCount),
        processedCount: format(processedCount),
        failedCount: failedCount > 0 ? format(failedCount) : null,
        url: this.getWebappUrl(hasImported ? '/transactions' : '/importer'),
      },
    });
  }

  async sendImportErrorEmail({
    errorMessage,
    ...recipient
  }: EmailRecipient & { errorMessage: string }): Promise<void> {
    await this.sendEmail({
      recipient,
      template: 'import-error',
      texts: (emails) => emails['import-error'],
      context: { errorMessage, url: this.getWebappUrl('/importer') },
    });
  }

  async sendExportCompletionEmail({
    transactionCount,
    csvContent,
    attachmentContent,
    attachmentFilename,
    exportFormatLabel = 'CSV',
    ...recipient
  }: EmailRecipient & {
    transactionCount: number;
    csvContent?: string;
    attachmentContent?: string;
    attachmentFilename?: string;
    exportFormatLabel?: string;
  }): Promise<void> {
    const finalAttachmentContent = attachmentContent ?? csvContent;

    if (!finalAttachmentContent) {
      this.logger.warn(
        'No attachment content provided for export completion email',
      );
      return;
    }

    const finalAttachmentFilename =
      attachmentFilename ??
      `guallet-export-${new Date().toISOString().split('T')[0]}.csv`;
    const { emails } = EMAIL_TEXTS[recipient.language ?? DEFAULT_LANGUAGE];

    await this.sendEmail({
      recipient,
      template: 'export-completion',
      texts: () => emails['export-completion'],
      context: {
        attachment: emails['export-completion'].attachment(exportFormatLabel),
        transactionCount: getNumberFormatter(recipient.language)(
          transactionCount,
        ),
      },
      attachments: [
        {
          filename: finalAttachmentFilename,
          content: finalAttachmentContent,
        },
      ],
    });
  }

  async sendExportErrorEmail({
    errorMessage,
    ...recipient
  }: EmailRecipient & { errorMessage: string }): Promise<void> {
    await this.sendEmail({
      recipient,
      template: 'export-error',
      texts: (emails) => emails['export-error'],
      context: { errorMessage, url: this.getWebappUrl('/settings/export') },
    });
  }

  async sendAuthOtpEmail({
    otp,
    type,
    ...recipient
  }: EmailRecipient & { otp: string; type: string }): Promise<void> {
    await this.sendEmail({
      recipient,
      template: 'auth-otp',
      texts: (emails) => ({
        ...emails['auth-otp'],
        ...emails[OTP_TEXTS[type] ?? 'auth-otp-verification'],
      }),
      context: { otp },
    });
  }

  async sendVerificationEmail({
    url,
    ...recipient
  }: EmailRecipient & { url: string }): Promise<void> {
    await this.sendEmail({
      recipient,
      template: 'auth-verification',
      texts: (emails) => emails['auth-verification'],
      context: { url },
    });
  }

  async sendEmailChangeNotice(recipient: EmailRecipient): Promise<void> {
    await this.sendEmail({
      recipient,
      template: 'auth-email-change-notice',
      texts: (emails) => emails['auth-email-change-notice'],
      context: { url: this.getWebappUrl('/login/forgot-password') },
    });
  }

  async sendAuthMagicLinkEmail({
    url,
    ...recipient
  }: EmailRecipient & { url: string }): Promise<void> {
    await this.sendEmail({
      recipient,
      template: 'auth-magic-link',
      texts: (emails) => emails['auth-magic-link'],
      context: { url },
    });
  }

  async sendPasswordResetEmail({
    url,
    ...recipient
  }: EmailRecipient & { url: string }): Promise<void> {
    await this.sendEmail({
      recipient,
      template: 'password-reset',
      texts: (emails) => emails['password-reset'],
      context: { url },
    });
  }

  async sendWelcomeEmail(recipient: EmailRecipient): Promise<void> {
    await this.sendEmail({
      recipient,
      template: 'welcome',
      texts: (emails) => emails.welcome,
      context: { url: this.getWebappUrl('/dashboard') },
    });
  }
}
