/**
 * HeatSeaker backend API endpoint paths
 * 
 * Source of truth: /docs/BACKEND_API_REFERENCE.md
 */

export const ENDPOINTS = {
  // Health checks (public)
  HEALTH: '/health',
  HEALTH_DB: '/health/db',

  // Race data (protected)
  TRACKS: '/api/races/tracks',
  ENTRIES_DAILY: '/api/races/entries/daily',
  WINNERS_DAILY: '/api/races/winners/daily',
} as const;

