import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EmailService } from './email.service';

@Injectable()
export class EmailEventListener {
  constructor(private readonly emailService: EmailService) {}

  @OnEvent('auth.email.password-reset')
  async handlePasswordReset(payload: {
    to: string;
    url: string;
    userName: string;
  }) {
    await this.emailService.sendPasswordResetEmail(payload);
  }

  @OnEvent('auth.email.otp')
  async handleOtp(payload: { to: string; otp: string; type: string }) {
    await this.emailService.sendAuthOtpEmail(payload);
  }

  @OnEvent('auth.email.verification')
  async handleVerification(payload: { to: string; url: string }) {
    await this.emailService.sendVerificationEmail(payload);
  }

  @OnEvent('auth.email.change-requested')
  async handleEmailChangeRequested(payload: { to: string }) {
    await this.emailService.sendEmailChangeNotice(payload);
  }

  @OnEvent('auth.email.magic-link')
  async handleMagicLink(payload: { to: string; url: string }) {
    await this.emailService.sendAuthMagicLinkEmail(payload);
  }

  @OnEvent('user.created')
  async handleUserCreated(payload: {
    userId: string;
    email: string;
    userName?: string;
  }) {
    await this.emailService.sendWelcomeEmail({
      to: payload.email,
      userName: payload.userName || 'there',
    });
  }
}
