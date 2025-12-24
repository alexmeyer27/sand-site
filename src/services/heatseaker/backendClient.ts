/**
 * Typed backend client for HeatSeaker API
 * 
 * Server-side only. Never expose API keys to the browser.
 */

import { getApiBaseUrl, getApiKey } from '@/src/lib/env';
import { httpRequest } from '@/src/lib/http';
import type { ApiResponse } from '@/src/types/api';
import type {
  Track,
  DailyRaceEntryRecord,
  DailyRaceWinnerRecord,
} from '@/src/types/races';
import { ENDPOINTS } from './endpoints';

/**
 * Health check response
 */
export interface HealthResponse {
  status: string;
  message: string;
  timestamp: string;
  version?: string;
}

/**
 * Tracks response
 */
export interface TracksResponse extends ApiResponse<Track[]> {
  tracks: Track[];
}

/**
 * Daily entries response
 */
export interface DailyEntriesResponse extends ApiResponse<DailyRaceEntryRecord[]> {
  date: string;
  trackCode: string | null;
  count: number;
  entries: DailyRaceEntryRecord[];
}

/**
 * Daily winners response
 */
export interface DailyWinnersResponse extends ApiResponse<DailyRaceWinnerRecord[]> {
  date: string;
  trackCode: string | null;
  count: number;
  winners: DailyRaceWinnerRecord[];
}

/**
 * Query parameters for daily endpoints
 */
export interface DailyQueryParams {
  date: string; // YYYY-MM-DD
  trackCode?: string;
}

/**
 * Backend API client
 */
export class BackendClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;

  constructor() {
    this.baseUrl = getApiBaseUrl();
    this.apiKey = getApiKey();
  }

  /**
   * Gets the base URL
   */
  private getUrl(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  /**
   * Gets headers with API key for protected endpoints
   */
  private getAuthHeaders(): Record<string, string> {
    return {
      'x-api-key': this.apiKey,
    };
  }

  /**
   * Health check (public)
   */
  async getHealth(): Promise<HealthResponse> {
    return httpRequest<HealthResponse>(this.getUrl(ENDPOINTS.HEALTH));
  }

  /**
   * Database health check (public)
   */
  async getHealthDb(): Promise<HealthResponse> {
    return httpRequest<HealthResponse>(this.getUrl(ENDPOINTS.HEALTH_DB));
  }

  /**
   * Get all tracks (protected)
   */
  async getTracks(): Promise<TracksResponse> {
    return httpRequest<TracksResponse>(this.getUrl(ENDPOINTS.TRACKS), {
      headers: this.getAuthHeaders(),
    });
  }

  /**
   * Get daily race entries (protected)
   */
  async getDailyEntries(params: DailyQueryParams): Promise<DailyEntriesResponse> {
    const url = new URL(this.getUrl(ENDPOINTS.ENTRIES_DAILY));
    url.searchParams.append('date', params.date);
    if (params.trackCode) {
      url.searchParams.append('trackCode', params.trackCode);
    }

    return httpRequest<DailyEntriesResponse>(url.toString(), {
      headers: this.getAuthHeaders(),
    });
  }

  /**
   * Get daily race winners (protected)
   */
  async getDailyWinners(params: DailyQueryParams): Promise<DailyWinnersResponse> {
    const url = new URL(this.getUrl(ENDPOINTS.WINNERS_DAILY));
    url.searchParams.append('date', params.date);
    if (params.trackCode) {
      url.searchParams.append('trackCode', params.trackCode);
    }

    return httpRequest<DailyWinnersResponse>(url.toString(), {
      headers: this.getAuthHeaders(),
    });
  }
}

/**
 * Singleton instance (server-side only)
 */
export const backendClient = new BackendClient();

