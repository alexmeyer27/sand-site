/**
 * Formatting utilities
 */

/**
 * Formats a date string to YYYY-MM-DD format
 * Accepts various input formats and normalizes to ISO date string
 */
export function formatDate(date: string | Date): string {
  if (typeof date === 'string') {
    // If already in YYYY-MM-DD format, return as-is
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return date;
    }
    // Try parsing as Date
    const parsed = new Date(date);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }
    // If parsing fails, return original (will be validated elsewhere)
    return date;
  }
  return date.toISOString().split('T')[0];
}

/**
 * Validates that a string is in YYYY-MM-DD format
 */
export function isValidDateFormat(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

/**
 * Safely converts a value to a number, returning null if invalid
 */
export function safeNumber(value: unknown): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = Number(value);
  return isNaN(num) ? null : num;
}

