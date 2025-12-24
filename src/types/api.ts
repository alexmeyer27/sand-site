/**
 * API response types
 */

/**
 * Standard success response wrapper
 */
export interface ApiSuccessResponse<T = unknown> {
	success: true;
	[key: string]: unknown;
}

/**
 * Standard error response wrapper
 */
export interface ApiErrorResponse {
	success: false;
	message: string;
	error?: string;
	errors?: string[];
}

/**
 * Discriminated union for API responses
 */
export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

