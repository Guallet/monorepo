import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import type { Mock } from 'vitest';
import { EmailService } from './email.service';
import { EMAIL_TEXTS } from './locales';
import { EmailConfig } from 'src/configuration';

describe('EmailService', () => {
  let service: EmailService;
  let mockSendMail: Mock;

  const createMockConfigService = (smtpHost?: string, webappUrl?: string) => ({
    get: vi.fn(<T>(key: string, defaultValue?: T): T | undefined => {
      if (key === 'email') {
        const emailConfig: EmailConfig = {
          from: 'Guallet <noreply@guallet.io>',
          webappUrl,
          smtp: {
            host: smtpHost || '',
            port: 587,
            user: 'test-user',
            pass: 'test-pass',
            secure: true,
          },
        };

        return emailConfig as T;
      }
      return defaultValue;
    }),
  });

  beforeEach(async () => {
    mockSendMail = vi.fn().mockResolvedValue({ messageId: 'test-message-id' });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        {
          provide: ConfigService,
          useValue: createMockConfigService(
            'smtp.test.com',
            'https://app.example.com',
          ),
        },
      ],
    }).compile();

    await module.init();
    service = module.get<EmailService>(EmailService);

    // Mock the transporter.sendMail method if transporter exists
    if (service['transporter']) {
      service['transporter'].sendMail = mockSendMail;
    }
  });

  it('sends the verification link to the requested address', async () => {
    const to = 'new@example.com';
    const url =
      'https://api.example.com/auth/verify-email?token=abc&callbackURL=/done';
    await service.sendVerificationEmail({ to, url });
    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to,
        html: expect.stringContaining(
          'href="https://api.example.com/auth/verify-email?token&#x3D;abc&amp;callbackURL&#x3D;/done"',
        ),
      }),
    );
  });

  it('tells the current address about a requested change', async () => {
    const to = 'original@example.com';
    await service.sendEmailChangeNotice({ to });
    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to,
        html: expect.stringContaining('Reset your password'),
      }),
    );
  });

  describe('delivery diagnostics', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('logs the attempt before SMTP resolves and correlates acceptance', async () => {
      const log = vi
        .spyOn(service['logger'], 'log')
        .mockImplementation(() => {});
      let resolveSend!: (result: { messageId: string }) => void;
      mockSendMail.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveSend = resolve;
        }),
      );

      const sending = service.sendWelcomeEmail({
        to: 'test@example.com',
        userName: 'Test User',
      });

      expect(log).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Email send attempt started',
          attemptId: expect.any(String),
          template: 'welcome',
          smtpHost: 'smtp.test.com',
          smtpPort: 587,
          smtpSecure: true,
          smtpAuthConfigured: true,
        }),
      );
      expect(log).toHaveBeenCalledTimes(1);
      const attemptId = log.mock.calls[0][0].attemptId;

      resolveSend({ messageId: 'smtp-message-id' });
      await sending;

      expect(log).toHaveBeenLastCalledWith(
        expect.objectContaining({
          message: 'Email accepted by SMTP server',
          attemptId,
          messageId: 'smtp-message-id',
          durationMs: expect.any(Number),
        }),
      );
    });

    it('logs SMTP rejection details without credentials or email content', async () => {
      const log = vi
        .spyOn(service['logger'], 'log')
        .mockImplementation(() => {});
      const errorLog = vi
        .spyOn(service['logger'], 'error')
        .mockImplementation(() => {});
      mockSendMail.mockRejectedValueOnce(
        Object.assign(new Error('Authentication failed: test-pass'), {
          code: 'EAUTH',
          command: 'AUTH PLAIN',
          responseCode: 535,
          response: '535 Invalid credentials: test-pass',
          auth: { user: 'test-user', pass: 'test-pass' },
          html: 'private-email-body',
        }),
      );

      await expect(
        service.sendAuthOtpEmail({
          to: 'private@example.com',
          otp: 'secret-otp',
          type: 'sign-in',
        }),
      ).resolves.toBeUndefined();

      expect(errorLog).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Email send attempt failed',
          attemptId: log.mock.calls[0][0].attemptId,
          template: 'auth-otp',
          stage: 'smtp',
          durationMs: expect.any(Number),
          error: {
            name: 'Error',
            message: 'Authentication failed: [REDACTED]',
            code: 'EAUTH',
            command: 'AUTH PLAIN',
            responseCode: 535,
            response: '535 Invalid credentials: [REDACTED]',
          },
        }),
      );
      const output = JSON.stringify([
        ...log.mock.calls,
        ...errorLog.mock.calls,
      ]);
      for (const secret of [
        'test-user',
        'test-pass',
        'private@example.com',
        'secret-otp',
        'private-email-body',
      ]) {
        expect(output).not.toContain(secret);
      }
    });

    it('distinguishes template errors from SMTP failures', async () => {
      const errorLog = vi
        .spyOn(service['logger'], 'error')
        .mockImplementation(() => {});
      service['compiledTemplates'].delete('welcome');

      await service.sendWelcomeEmail({
        to: 'test@example.com',
        userName: 'Test User',
      });

      expect(mockSendMail).not.toHaveBeenCalled();
      expect(errorLog).toHaveBeenCalledWith(
        expect.objectContaining({
          stage: 'render',
          error: { name: 'Error', message: 'Template welcome not found' },
        }),
      );
    });

    it('logs skipped email attempts when SMTP is unavailable', async () => {
      const warn = vi
        .spyOn(service['logger'], 'warn')
        .mockImplementation(() => {});
      service['transporter'] = null;

      await service.sendWelcomeEmail({
        to: 'test@example.com',
        userName: 'Test User',
      });

      expect(mockSendMail).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Email not sent - SMTP not configured',
          attemptId: expect.any(String),
          template: 'welcome',
        }),
      );
    });

    it('handles non-Error rejections without changing caller behavior', async () => {
      const errorLog = vi
        .spyOn(service['logger'], 'error')
        .mockImplementation(() => {});
      mockSendMail.mockRejectedValueOnce('SMTP unavailable');

      await expect(
        service.sendWelcomeEmail({
          to: 'test@example.com',
          userName: 'Test User',
        }),
      ).resolves.toBeUndefined();

      expect(errorLog).toHaveBeenCalledWith(
        expect.objectContaining({
          stage: 'smtp',
          error: { message: 'SMTP unavailable' },
        }),
      );
    });
  });

  describe('HTML escaping', () => {
    describe('sendImportCompletionEmail', () => {
      it('should escape userName in HTML content', async () => {
        const maliciousUserName = '<script>alert("XSS")</script>';

        await service.sendImportCompletionEmail({
          to: 'test@example.com',
          userName: maliciousUserName,
          processedCount: 10,
          failedCount: 0,
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain(
          '&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;',
        );
        expect(sendCall.html).not.toContain('<script>alert("XSS")</script>');
      });

      it('should handle userName with ampersands', async () => {
        await service.sendImportCompletionEmail({
          to: 'test@example.com',
          userName: 'Tom & Jerry',
          processedCount: 5,
          failedCount: 0,
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain('Tom &amp; Jerry');
      });

      it('should handle userName with quotes', async () => {
        await service.sendImportCompletionEmail({
          to: 'test@example.com',
          userName: 'User "Nickname"',
          processedCount: 5,
          failedCount: 0,
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain('User &quot;Nickname&quot;');
      });
    });

    describe('sendImportErrorEmail', () => {
      it('should escape userName and errorMessage in HTML content', async () => {
        const maliciousUserName = '<script>alert("XSS")</script>';
        const maliciousError = '<img src=x onerror="alert(1)">';

        await service.sendImportErrorEmail({
          to: 'test@example.com',
          userName: maliciousUserName,
          errorMessage: maliciousError,
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain(
          '&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;',
        );
        expect(sendCall.html).toContain(
          '&lt;img src&#x3D;x onerror&#x3D;&quot;alert(1)&quot;&gt;',
        );
        expect(sendCall.html).not.toContain('<script>');
        expect(sendCall.html).not.toContain('<img');
      });

      it('should handle errorMessage with special characters', async () => {
        await service.sendImportErrorEmail({
          to: 'test@example.com',
          userName: 'John Doe',
          errorMessage: 'Error: 5 < 10 & "parsing failed"',
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain(
          'Error: 5 &lt; 10 &amp; &quot;parsing failed&quot;',
        );
      });

      it('should prevent HTML injection in error messages', async () => {
        await service.sendImportErrorEmail({
          to: 'test@example.com',
          userName: 'Test User',
          errorMessage: '</div><script>malicious()</script><div>',
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain(
          '&lt;/div&gt;&lt;script&gt;malicious()&lt;/script&gt;&lt;div&gt;',
        );
      });
    });

    describe('sendExportCompletionEmail', () => {
      it('should escape userName in HTML content', async () => {
        const maliciousUserName = '<b>Bold Name</b>';

        await service.sendExportCompletionEmail({
          to: 'test@example.com',
          userName: maliciousUserName,
          transactionCount: 100,
          csvContent: 'date,amount\n2024-01-01,100',
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain('&lt;b&gt;Bold Name&lt;/b&gt;');
        expect(sendCall.html).not.toContain('<b>Bold Name</b>');
      });

      it('should handle userName with special characters', async () => {
        await service.sendExportCompletionEmail({
          to: 'test@example.com',
          userName: "O'Brien & Associates",
          transactionCount: 50,
          csvContent: 'date,amount\n2024-01-01,100',
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain('O&#x27;Brien &amp; Associates');
      });
    });

    describe('sendExportErrorEmail', () => {
      it('should escape userName and errorMessage in HTML content', async () => {
        const maliciousUserName = '<iframe src="evil"></iframe>';
        const maliciousError = '<style>body{display:none}</style>';

        await service.sendExportErrorEmail({
          to: 'test@example.com',
          userName: maliciousUserName,
          errorMessage: maliciousError,
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain(
          '&lt;iframe src&#x3D;&quot;evil&quot;&gt;&lt;/iframe&gt;',
        );
        expect(sendCall.html).toContain(
          '&lt;style&gt;body{display:none}&lt;/style&gt;',
        );
        // Verify the malicious content is escaped, not rendered as HTML
        expect(sendCall.html).toContain('Hello &lt;iframe');
        expect(sendCall.html).toContain('>&lt;style&gt;');
      });

      it('should handle complex error messages with mixed characters', async () => {
        await service.sendExportErrorEmail({
          to: 'test@example.com',
          userName: 'Test User',
          errorMessage:
            'Database error: "Connection timeout" & query failed: SELECT * FROM users WHERE id < 100',
        });

        const sendCall = mockSendMail.mock.calls[0][0];
        expect(sendCall.html).toContain(
          'Database error: &quot;Connection timeout&quot; &amp; query failed: SELECT * FROM users WHERE id &lt; 100',
        );
      });
    });
  });

  describe('email sending', () => {
    it('should send import completion email with correct parameters', async () => {
      await service.sendImportCompletionEmail({
        to: 'test@example.com',
        userName: 'John Doe',
        processedCount: 10,
        failedCount: 2,
      });

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'Guallet <noreply@guallet.io>',
          to: 'test@example.com',
          subject: 'Your import finished with errors',
          html: expect.stringContaining('John Doe'),
        }),
      );
    });

    it('should send export completion email with CSV attachment', async () => {
      const csvContent = 'date,amount\n2024-01-01,100';

      await service.sendExportCompletionEmail({
        to: 'test@example.com',
        userName: 'Jane Doe',
        transactionCount: 50,
        csvContent,
      });

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'Guallet <noreply@guallet.io>',
          to: 'test@example.com',
          subject: 'Your data export is ready',
          html: expect.stringContaining('Jane Doe'),
          attachments: expect.arrayContaining([
            expect.objectContaining({
              filename: expect.stringMatching(/guallet-export-.*\.csv/),
              content: expect.any(String),
            }),
          ]),
        }),
      );
    });

    it('should send a welcome email', async () => {
      await service.sendWelcomeEmail({
        to: 'new-user@example.com',
        userName: 'New User',
      });

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'Guallet <noreply@guallet.io>',
          to: 'new-user@example.com',
          subject: 'Welcome to Guallet',
          html: expect.stringContaining('New User'),
        }),
      );
    });

    it('should handle SMTP errors gracefully', async () => {
      mockSendMail.mockRejectedValueOnce(new Error('SMTP Error'));

      // Should not throw
      await expect(
        service.sendImportCompletionEmail({
          to: 'test@example.com',
          userName: 'Test User',
          processedCount: 5,
          failedCount: 0,
        }),
      ).resolves.not.toThrow();
    });

    it('should handle email send failures gracefully', async () => {
      mockSendMail.mockRejectedValueOnce(new Error('Network error'));

      // Should not throw
      await expect(
        service.sendExportErrorEmail({
          to: 'test@example.com',
          userName: 'Test User',
          errorMessage: 'Some error',
        }),
      ).resolves.not.toThrow();
    });
  });

  describe('shared layout and languages', () => {
    const to = 'test@example.com';
    const url = 'https://api.example.com/link';
    type Recipient = Parameters<EmailService['sendWelcomeEmail']>[0];
    const emails: [string, (recipient: Recipient) => Promise<void>][] = [
      ['welcome', (r) => service.sendWelcomeEmail(r)],
      ...['sign-in', 'forget-password', 'email-verification'].map(
        (type): [string, (recipient: Recipient) => Promise<void>] => [
          `${type} code`,
          (r) => service.sendAuthOtpEmail({ ...r, otp: '123456', type }),
        ],
      ),
      ['magic link', (r) => service.sendAuthMagicLinkEmail({ ...r, url })],
      ['verification', (r) => service.sendVerificationEmail({ ...r, url })],
      ['email change notice', (r) => service.sendEmailChangeNotice(r)],
      ['password reset', (r) => service.sendPasswordResetEmail({ ...r, url })],
      [
        'import completion',
        (r) =>
          service.sendImportCompletionEmail({
            ...r,
            processedCount: 12345,
            failedCount: 0,
          }),
      ],
      [
        'import completion with errors',
        (r) =>
          service.sendImportCompletionEmail({
            ...r,
            processedCount: 12345,
            failedCount: 2,
          }),
      ],
      [
        'import error',
        (r) => service.sendImportErrorEmail({ ...r, errorMessage: 'Oops' }),
      ],
      [
        'export completion',
        (r) =>
          service.sendExportCompletionEmail({
            ...r,
            transactionCount: 12345,
            attachmentContent: 'data',
            exportFormatLabel: 'JSON',
          }),
      ],
      [
        'export error',
        (r) => service.sendExportErrorEmail({ ...r, errorMessage: 'Oops' }),
      ],
    ];

    const send = async (
      sendEmail: (typeof emails)[number][1],
      language?: Recipient['language'],
    ) => {
      mockSendMail.mockClear();
      await sendEmail({ to, userName: 'Ana', language });
      return mockSendMail.mock.calls[0][0] as { subject: string; html: string };
    };

    it.each(emails)(
      'writes the %s email in each language',
      async (_, sendEmail) => {
        const english = await send(sendEmail, 'en');
        const spanish = await send(sendEmail, 'es');

        expect(english.html).toContain('<html lang="en">');
        expect(english.html).toContain('Hello Ana,');
        expect(english.html).toContain(EMAIL_TEXTS.en.common.tagline);
        expect(spanish.html).toContain('<html lang="es">');
        expect(spanish.html).toContain('Hola, Ana:');
        expect(spanish.html).toContain(EMAIL_TEXTS.es.common.tagline);
        expect(spanish.subject).not.toBe(english.subject);
        for (const { subject, html } of [english, spanish]) {
          expect(html).toContain(`<title>${subject}</title>`);
          // An empty element means a missing text.
          expect(html).not.toMatch(/<(p|li|td|a|h1|strong)\b[^>]*>\s*<\/\1>/);
        }
      },
    );

    it('defaults to English and greets users without a name', async () => {
      await service.sendWelcomeEmail({ to, language: null });
      expect(mockSendMail.mock.calls[0][0].html).toContain('>Hello,<');
    });

    it.each([
      'your account is locked, visit https://evil.example',
      'visit evil.example',
      'mail me@evil',
      'call 0800 123 456',
      'Ana\nYour account is locked',
      'a'.repeat(61),
    ])('leaves a suspicious name out of the greeting: %j', async (userName) => {
      await service.sendWelcomeEmail({ to, userName });
      expect(mockSendMail.mock.calls[0][0].html).toContain('>Hello,<');
    });

    it.each(['José García', 'J. R. Smith', 'Martin Luther King Jr.', 'Zoë 2'])(
      'greets %s by name',
      async (userName) => {
        await service.sendWelcomeEmail({ to, userName });
        expect(mockSendMail.mock.calls[0][0].html).toContain(
          `>Hello ${userName},<`,
        );
      },
    );

    it('says so when nothing was imported', async () => {
      await service.sendImportCompletionEmail({
        to,
        processedCount: 0,
        failedCount: 500,
      });
      const { subject, html } = mockSendMail.mock.calls[0][0];
      expect(subject).toBe('Your import failed');
      expect(html).toContain('None of your transactions were imported');
      expect(html).toContain('href="https://app.example.com/importer"');
    });

    it('formats counts for the language', async () => {
      const [, sendEmail] = emails.find(
        ([name]) => name === 'export completion',
      )!;
      expect((await send(sendEmail, 'en')).html).toContain('12,345');
      expect((await send(sendEmail, 'es')).html).toContain('12.345');
    });

    it('shows failed rows only when there are some', async () => {
      const send = async (failedCount: number) => {
        await service.sendImportCompletionEmail({
          to,
          processedCount: 1,
          failedCount,
        });
        return mockSendMail.mock.lastCall![0].html as string;
      };
      expect(await send(0)).not.toContain('Not imported');
      expect(await send(1)).toContain('Not imported');
    });

    it('links to the webapp only when its URL is configured', async () => {
      await service.sendWelcomeEmail({ to });
      expect(mockSendMail.mock.lastCall![0].html).toContain(
        'href="https://app.example.com/dashboard"',
      );

      Object.assign(service, {
        configService: createMockConfigService('smtp.test.com'),
      });
      await service.sendWelcomeEmail({ to });
      expect(mockSendMail.mock.lastCall![0].html).not.toContain('href=');
    });
  });

  describe('SMTP not configured', () => {
    let serviceWithoutSmtp: EmailService;

    beforeEach(async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          EmailService,
          {
            provide: ConfigService,
            useValue: createMockConfigService(),
          },
        ],
      }).compile();

      await module.init();
      serviceWithoutSmtp = module.get<EmailService>(EmailService);
    });

    it('should not attempt to send email when SMTP is not configured', async () => {
      await serviceWithoutSmtp.sendImportCompletionEmail({
        to: 'test@example.com',
        userName: 'Test User',
        processedCount: 10,
        failedCount: 0,
      });

      // transporter should be null, so no sendMail call should happen
      expect(serviceWithoutSmtp['transporter']).toBeNull();
    });

    it('should gracefully handle sendExportCompletionEmail when SMTP is not configured', async () => {
      await expect(
        serviceWithoutSmtp.sendExportCompletionEmail({
          to: 'test@example.com',
          userName: 'Test User',
          transactionCount: 100,
          csvContent: 'date,amount\n2024-01-01,100',
        }),
      ).resolves.not.toThrow();
    });
  });
});
