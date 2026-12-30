/**
 * The addresses that get trace headers: the API and nothing else. Sentry
 * matches a text anywhere in an address, so `https://api.example.com` would
 * also match `https://api.example.com.other.test/`.
 */
export function getTraceTargets(apiUrl: string): RegExp[] {
  const base = apiUrl.trim().replace(/\/+$/, '');
  if (!base) {
    return [];
  }
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  return [new RegExp(`^${escaped}(?:[/?#]|$)`)];
}
