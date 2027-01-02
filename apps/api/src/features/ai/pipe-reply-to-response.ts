import { BadGatewayException } from '@nestjs/common';
import { TextStreamPart, ToolSet } from 'ai';
import type { ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

async function* readText(
  stream: ReadableStream<TextStreamPart<ToolSet>>,
): AsyncGenerator<string> {
  for await (const part of stream) {
    // The SDK has already logged the error itself.
    if (part.type === 'error') throw new Error('The AI provider failed');
    if (part.type === 'text-delta' && part.text) yield part.text;
  }
}

/**
 * Writes the text of a reply as it arrives. Without any text the request fails
 * with an error of its own. Later a failure cuts the connection, because then
 * that is the only way to tell the client that it doesn't have the whole reply.
 */
export async function pipeReplyToResponse({
  stream,
  response,
}: {
  stream: ReadableStream<TextStreamPart<ToolSet>>;
  response: ServerResponse;
}): Promise<void> {
  const text = readText(stream);
  const first = await text.next().catch(() => null);
  if (response.destroyed) {
    await text.return(undefined);
    return;
  }
  if (!first || first.done) {
    throw new BadGatewayException('The AI provider did not reply');
  }

  response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
  async function* reply() {
    yield first!.value;
    yield* text;
  }
  // The pipeline has already cut the connection if this fails.
  await pipeline(Readable.from(reply()), response).catch(() => undefined);
}
