import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { parseAcceptLanguage } from './language';

/** The supported language the client asks for, if any. */
export const RequestLanguage = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    parseAcceptLanguage(
      context.switchToHttp().getRequest<Request>().headers['accept-language'],
    ),
);
