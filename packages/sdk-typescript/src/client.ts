// ─────────────────────────────────────────────────────────────
// Kairox TypeScript SDK — HTTP Client
// ─────────────────────────────────────────────────────────────
// Low-level HTTP client with retry, error handling, and streaming.

import type { KairoxOptions, KairoxErrorData } from './types';

const DEFAULT_BASE_URL = 'https://api.kairox.com/v1';
const DEFAULT_TIMEOUT = 30_000;
const DEFAULT_MAX_RETRIES = 3;
const RETRYABLE_STATUS_CODES = [408, 429, 500, 502, 503, 504];

// ─── Error Classes ────────────────────────────────────────

export class KairoxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KairoxError';
  }
}

export class APIError extends KairoxError {
  readonly status: number;
  readonly type: string;
  readonly detail?: string;

  constructor(data: KairoxErrorData) {
    super(data.title);
    this.name = 'APIError';
    this.status = data.status;
    this.type = data.type;
    this.detail = data.detail;
  }
}

export class AuthenticationError extends APIError {
  constructor(data: KairoxErrorData) {
    super(data);
    this.name = 'AuthenticationError';
  }
}

export class RateLimitError extends APIError {
  readonly retryAfter?: number;

  constructor(data: KairoxErrorData, retryAfter?: number) {
    super(data);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
}

export class NotFoundError extends APIError {
  constructor(data: KairoxErrorData) {
    super(data);
    this.name = 'NotFoundError';
  }
}

// ─── HTTP Client ──────────────────────────────────────────

export class HttpClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeout: number;
  private readonly maxRetries: number;
  private readonly defaultHeaders: Record<string, string>;

  constructor(options: KairoxOptions) {
    if (!options.apiKey) {
      throw new KairoxError('API key is required. Pass it as: new Kairox({ apiKey: "kx_live_..." })');
    }

    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.defaultHeaders = options.defaultHeaders ?? {};
  }

  async request<T>(
    method: string,
    path: string,
    options?: {
      body?: unknown;
      query?: Record<string, string | number | boolean | undefined>;
      headers?: Record<string, string>;
      idempotencyKey?: string;
    },
  ): Promise<T> {
    const url = this.buildUrl(path, options?.query);
    const headers: Record<string, string> = {
      'X-API-Key': this.apiKey,
      'Content-Type': 'application/json',
      'User-Agent': 'kairox-typescript/0.1.0',
      ...this.defaultHeaders,
      ...options?.headers,
    };

    if (options?.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }

    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await fetch(url, {
          method,
          headers,
          body: options?.body ? JSON.stringify(options.body) : undefined,
          signal: AbortSignal.timeout(this.timeout),
        });

        if (response.ok) {
          if (response.status === 204) return undefined as T;
          return (await response.json()) as T;
        }

        const errorData = (await response.json().catch(() => ({
          type: 'https://api.kairox.com/errors/unknown',
          title: `HTTP ${response.status}`,
          status: response.status,
        }))) as KairoxErrorData;

        const error = this.buildError(errorData, response);

        if (!RETRYABLE_STATUS_CODES.includes(response.status) || attempt === this.maxRetries) {
          throw error;
        }

        lastError = error;
        const delay = this.calculateBackoff(attempt, response);
        await this.sleep(delay);
      } catch (err) {
        if (err instanceof APIError) throw err;
        if (attempt === this.maxRetries) {
          throw new KairoxError(`Request failed after ${this.maxRetries} retries: ${(err as Error).message}`);
        }
        lastError = err as Error;
        await this.sleep(this.calculateBackoff(attempt));
      }
    }

    throw lastError ?? new KairoxError('Request failed');
  }

  async *stream(path: string): AsyncGenerator<string, void, undefined> {
    const url = this.buildUrl(path);
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-API-Key': this.apiKey,
        Accept: 'text/event-stream',
        'User-Agent': 'kairox-typescript/0.1.0',
        ...this.defaultHeaders,
      },
    });

    if (!response.ok || !response.body) {
      throw new KairoxError(`Stream request failed with status ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            yield line.slice(6);
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  private buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
    const url = new URL(`${this.baseUrl}${path}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  private buildError(data: KairoxErrorData, response: Response): APIError {
    switch (response.status) {
      case 401:
        return new AuthenticationError(data);
      case 404:
        return new NotFoundError(data);
      case 429: {
        const retryAfter = parseInt(response.headers.get('Retry-After') ?? '', 10) || undefined;
        return new RateLimitError(data, retryAfter);
      }
      default:
        return new APIError(data);
    }
  }

  private calculateBackoff(attempt: number, response?: Response): number {
    if (response?.headers.get('Retry-After')) {
      return parseInt(response.headers.get('Retry-After')!, 10) * 1000;
    }
    // Exponential backoff with jitter
    const base = Math.min(1000 * Math.pow(2, attempt), 30_000);
    const jitter = Math.random() * 500;
    return base + jitter;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
