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
 * Posts a step of the OAuth authorization flow and follows the redirect
 * Better Auth returns: the consent page, or the client's redirect URI.
 */
export function useOAuthStep(oauthQuery: string | null) {
  return useMutation({
    mutationFn: async ({ endpoint, body }: OAuthStepRequest) => {
      if (!oauthQuery) {
        throw new Error('Missing authorization request');
      }

      const { data, error } = await authClient.$fetch<OAuthRedirect>(endpoint, {
        method: 'POST',
        body: { ...body, oauth_query: oauthQuery },
      });
      if (error || !data?.url) {
        throw new Error(error?.message ?? 'Authorization failed');
      }
      return data.url;
    },
    onSuccess: (url) => {
      clearSignedOAuthQueries();
      globalThis.location.assign(url);
    },
  });
}
