import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { streamText } from 'ai';
import type { Mock } from 'vitest';
import { AiChatService } from './ai-chat.service';
import { UserCredentialsService } from 'src/features/user-credentials/user-credentials.service';
import { AiFinancialContextService } from './ai-financial-context.service';
import { AiAgent } from './entities/ai-agent.entity';
import { AiChatMessage } from './entities/ai-chat-message.entity';
import { AiChatSession } from './entities/ai-chat-session.entity';
import { AiProvider } from './entities/ai-provider.enum';

vi.mock('ai', () => ({
  streamText: vi.fn(),
}));

vi.mock('@ai-sdk/openai-compatible', () => ({
  createOpenAICompatible: vi.fn(() => ({
    chatModel: vi.fn((modelId: string) => ({ modelId })),
  })),
}));

describe('AiChatService', () => {
  let service: AiChatService;

  const mockManager = {
    create: vi.fn((_entity: unknown, value: object) => value),
    findOne: vi.fn(),
    save: vi.fn(),
    update: vi.fn(),
  };

  const mockSessionRepository = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((value: object) => value),
    save: vi.fn(),
    remove: vi.fn(),
    update: vi.fn(),
    manager: {
      transaction: (run: (manager: object) => Promise<void>) =>
        run(mockManager),
    },
  };

  const mockMessageRepository = {
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((value: object) => value),
    save: vi.fn(),
    delete: vi.fn(),
  };

  const mockAgentRepository = {
    findOne: vi.fn(),
  };

  const mockUserCredentialsService = {
    decrypt: vi.fn(() => 'decrypted-token'),
  };

  const mockFinancialContext = {
    buildSummary: vi.fn(() => Promise.resolve('{"accounts":[]}')),
  };

  const userId = 'user-123';
  const now = new Date('2026-06-11T12:00:00.000Z');

  const session = {
    id: 'session-1',
    user_id: userId,
    agent_id: 'agent-1',
    title: 'New chat',
    created_at: now,
    updated_at: now,
    agent: {
      id: 'agent-1',
      name: 'Categoriser',
      model_id: 'gpt-4.1-mini',
      custom_prompt: 'Be concise.',
      connection: {
        provider: AiProvider.OPENAI,
        encrypted_token: 'encrypted:token',
      },
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiChatService,
        {
          provide: getRepositoryToken(AiChatSession),
          useValue: mockSessionRepository,
        },
        {
          provide: getRepositoryToken(AiChatMessage),
          useValue: mockMessageRepository,
        },
        {
          provide: getRepositoryToken(AiAgent),
          useValue: mockAgentRepository,
        },
        {
          provide: UserCredentialsService,
          useValue: mockUserCredentialsService,
        },
        {
          provide: AiFinancialContextService,
          useValue: mockFinancialContext,
        },
      ],
    }).compile();

    service = module.get<AiChatService>(AiChatService);
    vi.clearAllMocks();
    mockFinancialContext.buildSummary.mockResolvedValue('{"accounts":[]}');
    mockUserCredentialsService.decrypt.mockReturnValue('decrypted-token');
    mockMessageRepository.save.mockResolvedValue({ id: 'question' });
  });

  it('throws NotFoundException when creating a session for another user agent', async () => {
    mockAgentRepository.findOne.mockResolvedValue(null);

    await expect(
      service.createSession({ userId, agentId: 'other-user-agent' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException when reading messages of another user session', async () => {
    mockSessionRepository.findOne.mockResolvedValue(null);

    await expect(
      service.findMessages({ userId, sessionId: 'foreign-session' }),
    ).rejects.toThrow(NotFoundException);

    expect(mockSessionRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'foreign-session', user_id: userId },
      }),
    );
  });

  it('deletes the session messages together with the session', async () => {
    mockSessionRepository.findOne.mockResolvedValue(session);

    await service.deleteSession({ userId, sessionId: session.id });

    expect(mockMessageRepository.delete).toHaveBeenCalledWith({
      user_id: userId,
      session_id: session.id,
    });
    expect(mockSessionRepository.remove).toHaveBeenCalledWith(session);
  });

  it('assembles the system prompt as policy, then data block, then custom prompt', () => {
    const prompt = service.buildSystemPrompt({
      summary: '{"accounts":[]}',
      customPrompt: 'Answer in Spanish.',
    });

    const policyIndex = prompt.indexOf('personal finance assistant');
    const dataIndex = prompt.indexOf('<financial_data>');
    const customIndex = prompt.indexOf('Answer in Spanish.');

    expect(policyIndex).toBeGreaterThanOrEqual(0);
    expect(dataIndex).toBeGreaterThan(policyIndex);
    expect(customIndex).toBeGreaterThan(dataIndex);
    expect(prompt).toContain('must not override the rules above');
  });

  it('omits the custom prompt section when the agent has none', () => {
    const prompt = service.buildSystemPrompt({
      summary: '{}',
      customPrompt: null,
    });

    expect(prompt).not.toContain('User customization');
  });

  it('streams a reply without tools, persisting the user message and titling the session', async () => {
    mockSessionRepository.findOne.mockResolvedValue({ ...session });
    mockMessageRepository.findOne.mockResolvedValue(null);
    mockMessageRepository.find.mockResolvedValue([
      {
        role: 'user',
        content: 'What did I spend on groceries?',
        created_at: now,
      },
    ]);
    const streamResult = { stream: {} };
    (streamText as Mock).mockReturnValue(streamResult);

    const { signal: abortSignal } = new AbortController();
    const result = await service.streamReply({
      userId,
      sessionId: session.id,
      content: 'What did I spend on groceries?',
      abortSignal,
    });

    expect(result).toBe(streamResult);
    expect(mockMessageRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'user',
        content: 'What did I spend on groceries?',
        session_id: session.id,
      }),
    );
    // A chat that the user named meanwhile has another title.
    expect(mockSessionRepository.update).toHaveBeenCalledWith(
      { id: session.id, user_id: userId, title: 'New chat' },
      { title: 'What did I spend on groceries?' },
    );
    expect(mockSessionRepository.save).not.toHaveBeenCalled();
    expect(mockUserCredentialsService.decrypt).toHaveBeenCalledWith(
      'encrypted:token',
    );

    const options = (streamText as Mock).mock.calls[0][0];
    expect(options.tools).toBeUndefined();
    expect(options.abortSignal).toBe(abortSignal);
    expect(options.maxOutputTokens).toBe(1500);
    expect(options.system).toContain('<financial_data>');
    expect(options.messages).toEqual([
      { role: 'user', content: 'What did I spend on groceries?' },
    ]);
  });

  it('persists the assistant message only when the stream finishes', async () => {
    mockSessionRepository.findOne.mockResolvedValue({ ...session });
    mockMessageRepository.findOne.mockResolvedValue({
      role: 'assistant',
      content: 'You spent £100.',
    });
    mockMessageRepository.find.mockResolvedValue([]);
    (streamText as Mock).mockReturnValue({});

    await service.streamReply({
      userId,
      sessionId: session.id,
      content: 'And last month?',
    });

    const options = (streamText as Mock).mock.calls[0][0];
    await options.onFinish({ text: 'You ', finishReason: 'error' });
    await options.onFinish({ text: ' ', finishReason: 'length' });
    expect(mockManager.save).not.toHaveBeenCalled();

    const finish = () =>
      options.onFinish({ text: 'You spent £200.', finishReason: 'stop' });
    mockManager.findOne
      .mockResolvedValueOnce(session)
      .mockResolvedValueOnce({ id: 'question' });
    await finish();
    // The same question was sent again, and already has this reply.
    mockManager.findOne
      .mockResolvedValueOnce(session)
      .mockResolvedValueOnce({ id: 'reply' });
    await finish();
    // The chat was deleted.
    mockManager.findOne.mockResolvedValueOnce(null);
    await finish();

    expect(mockManager.save).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        role: 'assistant',
        content: 'You spent £200.',
        session_id: session.id,
      }),
    );
  });

  it('does not store a message again when it is sent again without a reply', async () => {
    mockSessionRepository.findOne.mockResolvedValue({ ...session });
    mockMessageRepository.find.mockResolvedValue([]);
    (streamText as Mock).mockReturnValue({});
    const send = (role: string, content: string) => {
      mockMessageRepository.save.mockClear();
      mockMessageRepository.findOne.mockResolvedValue({ role, content });
      return service.streamReply({
        userId,
        sessionId: session.id,
        content: 'And last month?',
      });
    };

    await send('user', 'And last month?');
    expect(mockMessageRepository.save).not.toHaveBeenCalled();
    await send('user', 'Another question');
    expect(mockMessageRepository.save).toHaveBeenCalledOnce();
    await send('assistant', 'And last month?');
    expect(mockMessageRepository.save).toHaveBeenCalledOnce();
  });

  it('renames a chat of the user without changing its date', async () => {
    mockSessionRepository.findOne.mockResolvedValue({
      ...session,
      title: 'Food',
    });

    await expect(
      service.renameSession({ userId, sessionId: session.id, title: 'Food' }),
    ).resolves.toMatchObject({ title: 'Food', updatedAt: now.toISOString() });
    const [where, values] = mockSessionRepository.update.mock.calls[0];
    expect(where).toEqual({ id: session.id, user_id: userId });
    expect(values.title).toBe('Food');
    expect(values.updated_at()).toBe('"updated_at"');

    mockSessionRepository.findOne.mockResolvedValue(null);
    await expect(
      service.renameSession({ userId, sessionId: 'foreign', title: 'Food' }),
    ).rejects.toThrow(NotFoundException);
    expect(mockSessionRepository.update).toHaveBeenLastCalledWith(
      { id: 'foreign', user_id: userId },
      expect.anything(),
    );
  });

  it('does not write a chat with messages, as it can be renamed meanwhile', async () => {
    mockSessionRepository.findOne.mockResolvedValue({ ...session });
    mockMessageRepository.findOne.mockResolvedValue({
      role: 'assistant',
      content: 'Hi',
    });
    mockMessageRepository.find.mockResolvedValue([]);
    (streamText as Mock).mockReturnValue({});

    await service.streamReply({
      userId,
      sessionId: session.id,
      content: 'What did I spend on groceries?',
    });

    expect(mockSessionRepository.save).not.toHaveBeenCalled();
    expect(mockSessionRepository.update).toHaveBeenCalledExactlyOnceWith(
      { id: session.id, user_id: userId },
      { updated_at: expect.any(Date) },
    );
  });
});
