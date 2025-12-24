/**
 * Environment variable validation and access (server-only)
 * 
 * This module ensures required environment variables are present
 * and provides type-safe access to them.
 */

const requiredEnvVars = {
  HEATSEAKER_API_BASE_URL: process.env.HEATSEAKER_API_BASE_URL,
  HEATSEAKER_API_KEY: process.env.HEATSEAKER_API_KEY,
} as const;

/**
 * Validates that all required environment variables are present.
 * Throws an error if any are missing.
 */
export function validateEnv(): void {
  const missing: string[] = [];

  for (const [key, value] of Object.entries(requiredEnvVars)) {
    if (!value || value === '__REQUIRED__') {
      missing.push(key);
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`
    );
  }
}

/**
 * Gets the HeatSeaker API base URL.
 * Validates environment variables on first access.
 */
export function getApiBaseUrl(): string {
  validateEnv();
  return requiredEnvVars.HEATSEAKER_API_BASE_URL!;
}

/**
 * Gets the HeatSeaker API key.
 * Validates environment variables on first access.
 */
export function getApiKey(): string {
  validateEnv();
  return requiredEnvVars.HEATSEAKER_API_KEY!;
}

