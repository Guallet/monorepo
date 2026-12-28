import { createAuthClient } from 'better-auth/react';
import { emailOTPClient } from 'better-auth/client/plugins';

export interface CreateAuthClientOptions {
  baseURL: string;
  basePath?: string;
  /** The app's current language, for the emails the API sends. */
  getLanguage?: () => string | undefined;
}

/**
 * Creates a Guallet Auth client with the provided configuration.
 * This should be called by the consumer application with their specific baseURL.
 * It uses Better Auth under the hood, but abstracts away the implementation details from the consumer.
 *
 * @param options - Configuration options for the auth client
 * @param options.baseURL - The base URL of your API server
 * @param options.basePath - The path where auth routes are mounted (defaults to '/auth')
 * @param options.getLanguage - Returns the app's language, sent with every request
 * @returns A configured Guallet Auth client
 */
export function createGualletAuthClient(options: CreateAuthClientOptions) {
  const { baseURL, basePath = '/auth', getLanguage } = options;

  return createAuthClient({
    baseURL,
    basePath,
    fetchOptions: {
      credentials: 'include',
      onRequest: (context) => {
        const language = getLanguage?.();
        if (language) {
          context.headers.set('Accept-Language', language);
        }
      },
    },
    plugins: [emailOTPClient()],
  });
}
