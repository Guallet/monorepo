import { useMutation } from '@tanstack/react-query';
import { authClient } from '@/auth/auth';
import { clearSignedOAuthQueries } from '../models/signedOAuthQuery';

interface OAuthRedirect {
  redirect: boolean;
  url: string;
}

type OAuthStepRequest =
  | { endpoint: '/oauth2/continue'; body: { selected: true } }
  | { endpoint: '/oauth2/consent'; body: { accept: boolean } };

/**
 * A failed step. Screens show a translated message chosen by `code`; the
 * server's own message, in English, is kept only for debugging.
 */
export class OAuthStepError extends Error {
  readonly code: 'missingRequest' | 'failed';

  constructor(code: 'missingRequest' | 'failed', detail?: string) {
    super(detail ?? code);
    this.name = 'OAuthStepError';
    this.code = code;
  }
}

/**
 * Posts a step of the OAuth authorization flow and follows the redirect
 * Better Auth returns: the consent page, or the client's redirect URI.
 */
export function useOAuthStep(oauthQuery: string | null) {
  return useMutation({
    mutationFn: async ({ endpoint, body }: OAuthStepRequest) => {
      if (!oauthQuery) {
        throw new OAuthStepError('missingRequest');
      }

      const { data, error } = await authClient.$fetch<OAuthRedirect>(endpoint, {
        method: 'POST',
        body: { ...body, oauth_query: oauthQuery },
      });
      if (error || !data?.url) {
        throw new OAuthStepError('failed', error?.message);
      }
      return data.url;
    },
    onSuccess: (url) => {
      clearSignedOAuthQueries();
      globalThis.location.assign(url);
    },
  });
}
