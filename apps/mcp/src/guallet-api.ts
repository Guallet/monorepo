/**
 * Client for the API's internal, read-only MCP data endpoints. It sends the
 * shared internal key and the user's access token in an internal header; the
 * API verifies the token again and takes the user from it.
 */
export class GualletApiError extends Error {
  readonly status: number;
  readonly path: string;

  /** The message is the API's own and can repeat what the user searched for. */
  constructor(status: number, path: string, message: string) {
    super(message);
    this.name = 'GualletApiError';
    this.status = status;
    this.path = path;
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

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        headers: {
          accept: 'application/json',
          'x-guallet-internal-key': this.options.internalApiKey,
          'x-guallet-access-token': this.options.accessToken,
        },
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch (error) {
      // Its message quotes a header value that is not valid, such as a key
      // with a line break, so neither the message nor the cause is kept.
      throw new Error(
        `No response from the API for ${path} (${describeFailure(error)})`,
      );
    }

    if (!response.ok) {
      throw new GualletApiError(
        response.status,
        path,
        await readErrorMessage(response),
      );
    }

    try {
      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof SyntaxError) {
        // Its message quotes the body, which is the user's data.
        throw new Error(`Invalid JSON from the API for ${path}`);
      }
      throw error;
    }
  }
}

/** The network error code, such as ECONNREFUSED, or else the error's type. */
const describeFailure = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return 'unknown error';
  }
  const { cause } = error;
  if (cause instanceof Error && 'code' in cause) {
    return String(cause.code);
  }
  return error.name;
};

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
