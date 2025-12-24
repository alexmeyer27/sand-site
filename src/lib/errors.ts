/**
 * Error types for API integration
 */

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = 'ApiError';
    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ApiError);
    }
  }
}

/**
 * Creates an ApiError from a fetch response
 */
export async function createApiErrorFromResponse(
  response: Response
): Promise<ApiError> {
  let errorBody: unknown;
  let errorMessage: string;

  try {
    errorBody = await response.json();
    if (
      typeof errorBody === 'object' &&
      errorBody !== null &&
      'message' in errorBody &&
      typeof errorBody.message === 'string'
    ) {
      errorMessage = errorBody.message;
    } else if (
      typeof errorBody === 'object' &&
      errorBody !== null &&
      'error' in errorBody &&
      typeof errorBody.error === 'string'
    ) {
      errorMessage = errorBody.error;
    } else {
      errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    }
  } catch {
    errorMessage = `HTTP ${response.status}: ${response.statusText}`;
  }

  return new ApiError(response.status, errorMessage, errorBody);
}

