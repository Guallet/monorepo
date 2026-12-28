import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  parseAcceptLanguage,
  type SupportedLanguage,
} from 'src/utils/language';
import { User } from '../users/entities/user.entity';
import { EmailService } from './email.service';

interface AuthEmailEvent {
  to: string;
  /** Finds the user when the email goes to an address that isn't theirs yet. */
  userId?: string;
  /** `Accept-Language` header of the request that caused the email. */
  acceptLanguage?: string;
}

@Injectable()
export class EmailEventListener {
  private readonly logger = new Logger(EmailEventListener.name);

  constructor(
    private readonly emailService: EmailService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  @OnEvent('auth.email.password-reset')
  async handlePasswordReset(
    event: AuthEmailEvent & { url: string; userName: string },
  ) {
    await this.emailService.sendPasswordResetEmail({
      to: event.to,
      url: event.url,
      userName: event.userName,
      language: await this.getLanguage(event),
    });
  }

  @OnEvent('auth.email.otp')
  async handleOtp(event: AuthEmailEvent & { otp: string; type: string }) {
    await this.emailService.sendAuthOtpEmail({
      to: event.to,
      otp: event.otp,
      type: event.type,
      language: await this.getLanguage(event),
    });
  }

  @OnEvent('auth.email.verification')
  async handleVerification(event: AuthEmailEvent & { url: string }) {
    await this.emailService.sendVerificationEmail({
      to: event.to,
      url: event.url,
      language: await this.getLanguage(event),
    });
  }

  @OnEvent('auth.email.change-requested')
  async handleEmailChangeRequested(event: AuthEmailEvent) {
    await this.emailService.sendEmailChangeNotice({
      to: event.to,
      language: await this.getLanguage(event),
    });
  }

  @OnEvent('auth.email.magic-link')
  async handleMagicLink(event: AuthEmailEvent & { url: string }) {
    await this.emailService.sendAuthMagicLinkEmail({
      to: event.to,
      url: event.url,
      language: await this.getLanguage(event),
    });
  }

  @OnEvent('user.created')
  async handleUserCreated(event: {
    userId: string;
    email: string;
    userName?: string;
    acceptLanguage?: string;
  }) {
    await this.emailService.sendWelcomeEmail({
      to: event.email,
      userName: event.userName,
      // Too new to have saved a language.
      language: parseAcceptLanguage(event.acceptLanguage),
    });
  }

  /** The user's saved language, or else the one their client asks for. */
  private async getLanguage({
    to,
    userId,
    acceptLanguage,
  }: AuthEmailEvent): Promise<SupportedLanguage | undefined> {
    let saved: SupportedLanguage | null | undefined;
    try {
      const user = await this.users.findOne({
        select: { id: true, language: true },
        // Better Auth stores addresses in lower case.
        where: userId ? { id: userId } : { email: to.toLowerCase() },
      });
      saved = user?.language;
    } catch (error) {
      // The email matters more than its language.
      this.logger.warn('Could not read the language for an email', error);
    }
    return saved ?? parseAcceptLanguage(acceptLanguage);
  }
}
