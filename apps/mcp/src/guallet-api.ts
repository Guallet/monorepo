/**
 * Client for the API's internal, read-only MCP data endpoints. It sends the
 * shared internal key and the user's access token in an internal header; the
 * API verifies the token again and takes the user from it.
 */
export class GualletApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'GualletApiError';
    this.status = status;
  }
}

export type QueryValue = string | number | boolean | string[] | undefined;

export interface GualletApiClientOptions {
  apiUrl: string;
  internalApiKey: string;
  accessToken: string;
  timeoutMs: number;
  fetch?: typeof globalThis.fetch;
}

export class GualletApiClient {
  private readonly options: GualletApiClientOptions;
  private readonly fetchImpl: typeof globalThis.fetch;

  constructor(options: GualletApiClientOptions) {
    this.options = options;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  async get<T>(
    path: string,
    query: Record<string, QueryValue> = {},
  ): Promise<T> {
    const url = new URL(`${this.options.apiUrl}/internal/mcp/${path}`);
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) {
        continue;
      }
      url.searchParams.set(
        key,
        Array.isArray(value) ? value.join(',') : String(value),
      );
    }

    const response = await this.fetchImpl(url, {
      headers: {
        accept: 'application/json',
        'x-guallet-internal-key': this.options.internalApiKey,
        'x-guallet-access-token': this.options.accessToken,
      },
      signal: AbortSignal.timeout(this.options.timeoutMs),
    });

    if (!response.ok) {
      throw new GualletApiError(
        response.status,
        await readErrorMessage(response),
      );
    }

    return (await response.json()) as T;
  }
}

const readErrorMessage = async (response: Response): Promise<string> => {
  try {
    const body = (await response.json()) as {
      message?: unknown;
      error?: unknown;
    };
    const parts = [body.message, body.error].filter(
      (part): part is string => typeof part === 'string',
    );
    const message = [...new Set(parts)].join(': ');
    if (message) {
      return message;
    }
  } catch {
    // Fall through to the status text.
  }
  return response.statusText || `Request failed with status ${response.status}`;
};
