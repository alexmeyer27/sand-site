/**
 * HTTP client utilities
 * 
 * Provides a typed fetch wrapper with timeout, error handling, and JSON parsing.
 */

import { ApiError, createApiErrorFromResponse } from './errors';

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  body?: unknown;
  timeout?: number; // milliseconds, default 10000
  signal?: AbortSignal;
}

/**
 * Default timeout for HTTP requests (10 seconds)
 */
const DEFAULT_TIMEOUT = 10000;

/**
 * Creates an AbortController with a timeout
 */
function createTimeoutSignal(timeout: number): AbortController {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), timeout);
  return controller;
}

/**
 * Typed fetch wrapper with timeout and error handling
 * 
 * @param url - The URL to fetch
 * @param options - Request options
 * @returns Parsed JSON response
 * @throws ApiError if the request fails
 */
export async function httpRequest<T = unknown>(
  url: string,
  options: HttpRequestOptions = {}
): Promise<T> {
  const {
    method = 'GET',
    headers = {},
    body,
    timeout = DEFAULT_TIMEOUT,
    signal: externalSignal,
  } = options;

  // Create timeout controller
  const timeoutController = createTimeoutSignal(timeout);
  const signals: AbortSignal[] = [timeoutController.signal];

  // Combine with external signal if provided
  if (externalSignal) {
    signals.push(externalSignal);
  }

  // Create combined abort signal
  const abortController = new AbortController();
  signals.forEach((sig) => {
    sig.addEventListener('abort', () => abortController.abort());
  });

  try {
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: abortController.signal,
    });

    if (!response.ok) {
      throw await createApiErrorFromResponse(response);
    }

    // Handle empty responses
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      // Some endpoints might return non-JSON (e.g., health checks)
      const text = await response.text();
      return (text ? JSON.parse(text) : {}) as T;
    }

    const data = await response.json();
    return data as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError(
        408,
        `Request timeout after ${timeout}ms`,
        undefined,
        error
      );
    }

    // Network errors or other fetch failures
    throw new ApiError(
      0,
      `Network error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      undefined,
      error instanceof Error ? error : undefined
    );
  }
}

