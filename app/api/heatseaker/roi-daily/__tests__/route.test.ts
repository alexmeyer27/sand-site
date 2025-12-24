import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET } from '../route';
import { NextRequest } from 'next/server';
import * as backendClientModule from '@/src/services/heatseaker/backendClient';
import { ApiError } from '@/src/lib/errors';

// Mock the backend client
vi.mock('@/src/services/heatseaker/backendClient');

describe('GET /api/heatseaker/roi-daily', () => {
  const mockGetDailyEntries = vi.fn();
  const mockGetDailyWinners = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(backendClientModule.backendClient).getDailyEntries =
      mockGetDailyEntries;
    vi.mocked(backendClientModule.backendClient).getDailyWinners =
      mockGetDailyWinners;
  });

  it('should return 400 for missing date parameter', async () => {
    const request = new NextRequest('http://localhost:3000/api/heatseaker/roi-daily');
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.message).toContain('date');
  });

  it('should return 400 for invalid date format', async () => {
    const request = new NextRequest(
      'http://localhost:3000/api/heatseaker/roi-daily?date=2025/01/27'
    );
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.message).toContain('date format');
  });

  it('should return 400 for invalid betAmount', async () => {
    const request = new NextRequest(
      'http://localhost:3000/api/heatseaker/roi-daily?date=2025-01-27&betAmount=-5'
    );
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.message).toContain('betAmount');
  });

  it('should return ROI summary for valid request', async () => {
    mockGetDailyEntries.mockResolvedValue({
      success: true,
      date: '2025-01-27',
      trackCode: null,
      count: 2,
      entries: [
        {
          race_id: 'AQU_20250127_03',
          race_date: '2025-01-27',
          race_number: 3,
          track_code: 'AQU',
          track_name: 'AQUEDUCT',
          horse_number: 1,
        },
        {
          race_id: 'AQU_20250127_04',
          race_date: '2025-01-27',
          race_number: 4,
          track_code: 'AQU',
          track_name: 'AQUEDUCT',
          horse_number: 2,
        },
      ],
    });

    mockGetDailyWinners.mockResolvedValue({
      success: true,
      date: '2025-01-27',
      trackCode: null,
      count: 1,
      winners: [
        {
          race_id: 'AQU_20250127_03',
          race_date: '2025-01-27',
          race_number: 3,
          track_code: 'AQU',
          track_name: 'AQUEDUCT',
          winning_horse_number: 1,
          winning_payout_2_dollar: 10.0,
        },
      ],
    });

    const request = new NextRequest(
      'http://localhost:3000/api/heatseaker/roi-daily?date=2025-01-27'
    );
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.date).toBe('2025-01-27');
    expect(data.summary).toBeDefined();
    expect(data.summary.totalBets).toBe(2);
    expect(data.summary.totalWins).toBe(1);
    expect(data.entriesCount).toBe(2);
    expect(data.winnersCount).toBe(1);
  });

  it('should handle backend API errors', async () => {
    const apiError = new ApiError(403, 'Forbidden: Invalid API key');
    mockGetDailyEntries.mockRejectedValue(apiError);

    const request = new NextRequest(
      'http://localhost:3000/api/heatseaker/roi-daily?date=2025-01-27'
    );
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(403);
    expect(data.success).toBe(false);
    expect(data.message).toBe('Forbidden: Invalid API key');
  });

  it('should use custom betAmount when provided', async () => {
    mockGetDailyEntries.mockResolvedValue({
      success: true,
      date: '2025-01-27',
      trackCode: null,
      count: 1,
      entries: [
        {
          race_id: 'AQU_20250127_03',
          race_date: '2025-01-27',
          race_number: 3,
          track_code: 'AQU',
          track_name: 'AQUEDUCT',
          horse_number: 1,
        },
      ],
    });

    mockGetDailyWinners.mockResolvedValue({
      success: true,
      date: '2025-01-27',
      trackCode: null,
      count: 1,
      winners: [
        {
          race_id: 'AQU_20250127_03',
          race_date: '2025-01-27',
          race_number: 3,
          track_code: 'AQU',
          track_name: 'AQUEDUCT',
          winning_horse_number: 1,
          winning_payout_2_dollar: 10.0,
        },
      ],
    });

    const request = new NextRequest(
      'http://localhost:3000/api/heatseaker/roi-daily?date=2025-01-27&betAmount=5'
    );
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.betAmount).toBe(5);
    expect(data.summary.totalBetAmount).toBe(5);
  });
});

