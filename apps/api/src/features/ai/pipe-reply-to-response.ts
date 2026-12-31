import { TextStreamPart, ToolSet, pipeTextStreamToResponse } from 'ai';
import type { ServerResponse } from 'node:http';

/**
 * Writes the text of a reply as it arrives. A reply that fails cuts the
 * connection, because after the first byte that is the only way to tell the
 * client that what it has isn't the whole reply.
 */
export async function pipeReplyToResponse({
  stream,
  response,
}: {
  stream: ReadableStream<TextStreamPart<ToolSet>>;
  response: ServerResponse;
}): Promise<void> {
  await pipeTextStreamToResponse({
    response,
    stream: stream.pipeThrough(
      new TransformStream<TextStreamPart<ToolSet>, string>({
        transform(part, controller) {
          if (part.type === 'text-delta') controller.enqueue(part.text);
          if (part.type === 'error') response.destroy();
        },
      }),
    ),
  });
}
