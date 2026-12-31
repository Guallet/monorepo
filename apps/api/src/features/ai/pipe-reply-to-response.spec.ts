import type { TextStreamPart, ToolSet } from 'ai';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pipeReplyToResponse } from './pipe-reply-to-response';

describe('pipeReplyToResponse', () => {
  let server: Server;

  const request = async (parts: object[]) => {
    server = createServer((_request, response) => {
      const stream = new ReadableStream<TextStreamPart<ToolSet>>({
        async start(controller) {
          for (const part of parts) {
            controller.enqueue(part as TextStreamPart<ToolSet>);
            await new Promise((resolve) => setTimeout(resolve, 5));
          }
          controller.close();
        },
      });
      void pipeReplyToResponse({ stream, response });
    });
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address() as AddressInfo;
    return await fetch(`http://127.0.0.1:${port}`);
  };

  afterEach(() => server.close());

  it('writes only the text of the reply', async () => {
    const response = await request([
      { type: 'reasoning-delta', id: '1', text: 'Hmm' },
      { type: 'text-delta', id: '2', text: 'On ' },
      { type: 'text-delta', id: '2', text: 'food.' },
    ]);

    await expect(response.text()).resolves.toBe('On food.');
  });

  it('cuts the connection when the provider fails', async () => {
    const response = await request([
      { type: 'text-delta', id: '1', text: 'On ' },
      { type: 'error', error: new Error('provider down') },
    ]);

    await expect(response.text()).rejects.toThrow();
  });
});
