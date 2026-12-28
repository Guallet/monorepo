import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { EmailEventListener } from './email-event.listener';
import { EmailService } from './email.service';

const to = 'User@example.com';
const url = 'https://api.example.com/link';

describe('EmailEventListener', () => {
  let listener: EmailEventListener;
  const findOne = vi.fn();
  const emailService = {
    sendPasswordResetEmail: vi.fn(),
    sendAuthOtpEmail: vi.fn(),
    sendAuthMagicLinkEmail: vi.fn(),
    sendVerificationEmail: vi.fn(),
    sendEmailChangeNotice: vi.fn(),
    sendWelcomeEmail: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    findOne.mockResolvedValue({ id: 'user-123', language: 'es' });
    const module = await Test.createTestingModule({
      providers: [
        EmailEventListener,
        { provide: EmailService, useValue: emailService },
        { provide: getRepositoryToken(User), useValue: { findOne } },
      ],
    }).compile();
    listener = module.get(EmailEventListener);
  });

  it('sends each auth email in the saved language', async () => {
    const language = 'es';
    await listener.handlePasswordReset({ to, url, userName: 'Alice' });
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith({
      to,
      url,
      userName: 'Alice',
      language,
    });
    await listener.handleOtp({ to, otp: '123456', type: 'sign-in' });
    expect(emailService.sendAuthOtpEmail).toHaveBeenCalledWith({
      to,
      otp: '123456',
      type: 'sign-in',
      language,
    });
    await listener.handleMagicLink({ to, url });
    expect(emailService.sendAuthMagicLinkEmail).toHaveBeenCalledWith({
      to,
      url,
      language,
    });
    await listener.handleVerification({ to, url });
    expect(emailService.sendVerificationEmail).toHaveBeenCalledWith({
      to,
      url,
      language,
    });
    await listener.handleEmailChangeRequested({ to });
    expect(emailService.sendEmailChangeNotice).toHaveBeenCalledWith({
      to,
      language,
    });
  });

  it('finds the user by id, or else by lower-case address', async () => {
    await listener.handleVerification({ to, url, userId: 'user-123' });
    expect(findOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { id: 'user-123' } }),
    );
    await listener.handleMagicLink({ to, url });
    expect(findOne).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { email: 'user@example.com' } }),
    );
  });

  it('prefers the saved language to the requested one', async () => {
    await listener.handleMagicLink({ to, url, acceptLanguage: 'en' });
    expect(emailService.sendAuthMagicLinkEmail).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'es' }),
    );
  });

  it.each([
    ['an unknown address', () => findOne.mockResolvedValue(null)],
    ['no saved language', () => findOne.mockResolvedValue({ language: null })],
    ['a failed lookup', () => findOne.mockRejectedValue(new Error('down'))],
  ])('uses the requested language with %s', async (_, arrange) => {
    arrange();
    await listener.handleMagicLink({ to, url, acceptLanguage: 'es-MX,en' });
    expect(emailService.sendAuthMagicLinkEmail).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'es' }),
    );
  });

  it('welcomes new users in the language they signed up in', async () => {
    await listener.handleUserCreated({
      userId: 'user-123',
      email: to,
      userName: 'Alice',
      acceptLanguage: 'es',
    });
    expect(emailService.sendWelcomeEmail).toHaveBeenCalledWith({
      to,
      userName: 'Alice',
      language: 'es',
    });
  });
});
