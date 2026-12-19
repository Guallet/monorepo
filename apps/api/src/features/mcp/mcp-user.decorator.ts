import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { McpInternalRequest } from './mcp-internal.guard';

/** The user id that `McpInternalGuard` accepted for this request. */
export const McpUserId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context.switchToHttp().getRequest<McpInternalRequest>();
    if (!request.mcpUserId) {
      throw new Error('McpUserId requires McpInternalGuard');
    }
    return request.mcpUserId;
  },
);
