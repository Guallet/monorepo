import * as Sentry from '@sentry/node';
import { buildSentryOptions } from './sentry-options.ts';

Sentry.init(buildSentryOptions(process.env));
