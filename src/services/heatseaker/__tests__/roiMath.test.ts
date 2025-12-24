import { describe, it, expect } from 'vitest';
import { computeDailyRoiSummary } from '../roiMath';
import type {
  DailyRaceEntryRecord,
  DailyRaceWinnerRecord,
} from '@/src/types/races';

describe('computeDailyRoiSummary', () => {
  it('should return zeros for 0 entries', () => {
    const result = computeDailyRoiSummary([], []);
    expect(result).toEqual({
      totalBets: 0,
      totalWins: 0,
      winRatePct: 0,
      totalBetAmount: 0,
      totalPayout: 0,
      netProfit: 0,
      roiPct: 0,
    });
  });

  it('should return zeros for entries but no winners', () => {
    const entries: DailyRaceEntryRecord[] = [
      {
        race_id: 'AQU_20250127_03',
        race_date: '2025-01-27',
        race_number: 3,
        track_code: 'AQU',
        track_name: 'AQUEDUCT',
        horse_number: 1,
      },
    ];

    const result = computeDailyRoiSummary(entries, []);
    expect(result.totalBets).toBe(1);
    expect(result.totalWins).toBe(0);
    expect(result.winRatePct).toBe(0);
    expect(result.totalBetAmount).toBe(2.0);
    expect(result.totalPayout).toBe(0);
    expect(result.netProfit).toBe(-2.0);
    expect(result.roiPct).toBe(-100);
  });

  it('should calculate ROI for one winner with payout', () => {
    const entries: DailyRaceEntryRecord[] = [
      {
        race_id: 'AQU_20250127_03',
        race_date: '2025-01-27',
        race_number: 3,
        track_code: 'AQU',
        track_name: 'AQUEDUCT',
        horse_number: 1,
      },
    ];

    const winners: DailyRaceWinnerRecord[] = [
      {
        race_id: 'AQU_20250127_03',
        race_date: '2025-01-27',
        race_number: 3,
        track_code: 'AQU',
        track_name: 'AQUEDUCT',
        winning_horse_number: 1,
        winning_payout_2_dollar: 12.50,
      },
    ];

    const result = computeDailyRoiSummary(entries, winners);
    expect(result.totalBets).toBe(1);
    expect(result.totalWins).toBe(1);
    expect(result.winRatePct).toBe(100);
    expect(result.totalBetAmount).toBe(2.0);
    expect(result.totalPayout).toBe(12.50);
    expect(result.netProfit).toBe(10.50);
    expect(result.roiPct).toBe(525); // (10.50 / 2.0) * 100
  });

  it('should treat null payout as 0', () => {
    const entries: DailyRaceEntryRecord[] = [
      {
        race_id: 'AQU_20250127_03',
        race_date: '2025-01-27',
        race_number: 3,
        track_code: 'AQU',
        track_name: 'AQUEDUCT',
        horse_number: 1,
      },
    ];

    const winners: DailyRaceWinnerRecord[] = [
      {
        race_id: 'AQU_20250127_03',
        race_date: '2025-01-27',
        race_number: 3,
        track_code: 'AQU',
        track_name: 'AQUEDUCT',
        winning_horse_number: 1,
        winning_payout_2_dollar: null,
      },
    ];

    const result = computeDailyRoiSummary(entries, winners);
    expect(result.totalWins).toBe(1);
    expect(result.totalPayout).toBe(0);
    expect(result.netProfit).toBe(-2.0);
  });

  it('should correctly map winners by race_id', () => {
    const entries: DailyRaceEntryRecord[] = [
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
      {
        race_id: 'BEL_20250127_01',
        race_date: '2025-01-27',
        race_number: 1,
        track_code: 'BEL',
        track_name: 'BELMONT',
        horse_number: 3,
      },
    ];

    const winners: DailyRaceWinnerRecord[] = [
      {
        race_id: 'AQU_20250127_03',
        race_date: '2025-01-27',
        race_number: 3,
        track_code: 'AQU',
        track_name: 'AQUEDUCT',
        winning_horse_number: 1,
        winning_payout_2_dollar: 10.0,
      },
      {
        race_id: 'BEL_20250127_01',
        race_date: '2025-01-27',
        race_number: 1,
        track_code: 'BEL',
        track_name: 'BELMONT',
        winning_horse_number: 3,
        winning_payout_2_dollar: 8.0,
      },
      // Note: AQU_20250127_04 has no winner (entry horse_number 2, but winner is different)
    ];

    const result = computeDailyRoiSummary(entries, winners);
    expect(result.totalBets).toBe(3);
    expect(result.totalWins).toBe(2); // Only first and third entries won
    expect(result.winRatePct).toBeCloseTo(66.67, 2);
    expect(result.totalBetAmount).toBe(6.0);
    expect(result.totalPayout).toBe(18.0);
    expect(result.netProfit).toBe(12.0);
    expect(result.roiPct).toBe(200); // (12.0 / 6.0) * 100
  });

  it('should use custom betAmount', () => {
    const entries: DailyRaceEntryRecord[] = [
      {
        race_id: 'AQU_20250127_03',
        race_date: '2025-01-27',
        race_number: 3,
        track_code: 'AQU',
        track_name: 'AQUEDUCT',
        horse_number: 1,
      },
    ];

    const winners: DailyRaceWinnerRecord[] = [
      {
        race_id: 'AQU_20250127_03',
        race_date: '2025-01-27',
        race_number: 3,
        track_code: 'AQU',
        track_name: 'AQUEDUCT',
        winning_horse_number: 1,
        winning_payout_2_dollar: 10.0,
      },
    ];

    const result = computeDailyRoiSummary(entries, winners, 5.0);
    expect(result.totalBetAmount).toBe(5.0);
    expect(result.totalPayout).toBe(10.0);
    expect(result.netProfit).toBe(5.0);
    expect(result.roiPct).toBe(100); // (5.0 / 5.0) * 100
  });
});

