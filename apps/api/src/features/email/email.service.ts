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

interface SendEmailOptions {
  to: string;
  subject: string;
  template: string;
  // oxlint-disable-next-line typescript/no-explicit-any
  context: Record<string, any>;
  attachments?: nodemailer.SendMailOptions['attachments'];
}

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private transporter: Transporter<SMTPTransport.SentMessageInfo> | null = null;
  private readonly templatesDir = path.join(__dirname, 'templates');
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
   * Load and compile all handlebars templates
   */
  private loadTemplates(): void {
    if (!fs.existsSync(this.templatesDir)) {
      this.logger.warn(`Templates directory not found: ${this.templatesDir}`);
      return;
    }

    const files = fs
      .readdirSync(this.templatesDir)
      .filter((file) => file.endsWith('.hbs'));

    for (const templateFile of files) {
      try {
        const templatePath = path.join(this.templatesDir, templateFile);
        const templateContent = fs.readFileSync(templatePath, 'utf-8');
        const templateName = templateFile.replace('.hbs', '');
        this.compiledTemplates.set(
          templateName,
          Handlebars.compile(templateContent),
        );
      } catch (error) {
        this.logger.error(
          `Failed to load template ${templateFile}: ${String(error)}`,
        );
      }
    }
    this.logger.log(`Loaded ${this.compiledTemplates.size} email templates`);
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
    const { to, subject, template, context, attachments } = options;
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
      const html = this.renderTemplate(template, context);
      stage = 'smtp';

      const result = await this.transporter.sendMail({
        from: this.defaultFrom,
        to,
        subject,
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
    to,
    userName,
    processedCount,
    failedCount,
  }: {
    to: string;
    userName: string;
    processedCount: number;
    failedCount: number;
  }): Promise<void> {
    const totalCount = processedCount + failedCount;
    await this.sendEmail({
      to,
      subject: 'CSV Import Complete',
      template: 'import-completion',
      context: {
        userName,
        processedCount,
        failedCount,
        totalCount,
        status:
          failedCount === 0
            ? 'successfully completed'
            : 'completed with some errors',
        showFailedCount: failedCount > 0,
        year: new Date().getFullYear(),
      },
    });
  }

  async sendImportErrorEmail({
    to,
    userName,
    errorMessage,
  }: {
    to: string;
    userName: string;
    errorMessage: string;
  }): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'CSV Import Failed',
      template: 'import-error',
      context: {
        userName,
        errorMessage,
        year: new Date().getFullYear(),
      },
    });
  }

  async sendExportCompletionEmail({
    to,
    userName,
    transactionCount,
    csvContent,
    attachmentContent,
    attachmentFilename,
    exportFormatLabel,
  }: {
    to: string;
    userName: string;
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
    const finalExportFormatLabel = exportFormatLabel ?? 'CSV';

    await this.sendEmail({
      to,
      subject: 'Your Data Export is Ready',
      template: 'export-completion',
      context: {
        userName,
        transactionCount,
        exportFormatLabel: finalExportFormatLabel,
        year: new Date().getFullYear(),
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
    to,
    userName,
    errorMessage,
  }: {
    to: string;
    userName: string;
    errorMessage: string;
  }): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Data Export Failed',
      template: 'export-error',
      context: {
        userName,
        errorMessage,
        year: new Date().getFullYear(),
      },
    });
  }

  async sendAuthOtpEmail({
    to,
    otp,
    type,
  }: {
    to: string;
    otp: string;
    type: string;
  }): Promise<void> {
    const action = type === 'sign-in' ? 'sign in to' : 'verify';
    await this.sendEmail({
      to,
      subject: 'Your Verification Code',
      template: 'auth-otp',
      context: {
        otp,
        action,
        year: new Date().getFullYear(),
      },
    });
  }

  async sendVerificationEmail({
    to,
    url,
  }: {
    to: string;
    url: string;
  }): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Confirm your Guallet email address',
      template: 'auth-verification',
      context: { url },
    });
  }

  async sendEmailChangeNotice({ to }: { to: string }): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Your Guallet email address is being changed',
      template: 'auth-email-change-notice',
      context: {},
    });
  }

  async sendAuthMagicLinkEmail({
    to,
    url,
  }: {
    to: string;
    url: string;
  }): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Sign in to Guallet',
      template: 'auth-magic-link',
      context: {
        url,
        year: new Date().getFullYear(),
      },
    });
  }

  async sendPasswordResetEmail({
    to,
    url,
    userName,
  }: {
    to: string;
    url: string;
    userName: string;
  }): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Reset Your Password',
      template: 'password-reset',
      context: {
        url,
        userName,
        year: new Date().getFullYear(),
      },
    });
  }

  async sendWelcomeEmail({
    to,
    userName,
  }: {
    to: string;
    userName: string;
  }): Promise<void> {
    await this.sendEmail({
      to,
      subject: 'Welcome to Guallet',
      template: 'welcome',
      context: {
        userName,
        year: new Date().getFullYear(),
      },
    });
  }
}
