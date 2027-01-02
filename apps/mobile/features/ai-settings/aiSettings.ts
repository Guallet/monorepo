import { changeErrorMessage } from '@/utils/onlineOnly';
import { ApiError, type AiProvider } from '@guallet/api-client';

export const providerLabels: Record<AiProvider, string> = {
  openai: 'OpenAI',
  openrouter: 'OpenRouter',
  vercel_ai_gateway: 'Vercel AI Gateway',
};

/** Why a provider wasn't saved. The API checks its token with the provider. */
export function getProviderError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 400) return 'The provider rejected this API token.';
    if (error.status === 429) {
      return 'Too many attempts. Wait a minute and try again.';
    }
    if (error.status === 502) {
      return 'Couldn’t check the API token with the provider. Try again later.';
    }
  }
  return changeErrorMessage(error, 'Couldn’t save the provider. Try again.');
}

/** What to send for a field: nothing if the user left it as it was. */
export const getChange = (value: string, before: string) =>
  value === before ? undefined : value;

/** Whether a form still has the values it was loaded with. */
export const hasSameValues = <T extends object>(values: T, others: T) =>
  JSON.stringify(values) === JSON.stringify(others);
