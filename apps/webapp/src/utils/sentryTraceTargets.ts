/**
 * The addresses that get trace headers: the API and nothing else. Sentry
 * matches a text anywhere in an address, so `https://api.example.com` would
 * also match `https://api.example.com.other.test/`.
 */
export function getTraceTargets(apiUrl: string | undefined): RegExp[] {
  if (!apiUrl) {
    return [];
  }
  let url: URL;
  try {
    // Sentry compares complete addresses, as the browser writes them.
    url = new URL(apiUrl, globalThis.location?.href);
  } catch {
    return [];
  }
  const base = `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
  return [new RegExp(`^${escaped}(?:[/?#]|$)`)];
}
