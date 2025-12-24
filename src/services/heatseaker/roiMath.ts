/**
 * ROI calculation logic (pure functions, testable)
 */

import type { DailyRaceEntryRecord, DailyRaceWinnerRecord } from '@/src/types/races';
import type { DailyRoiSummary } from '@/src/types/roi';

/**
 * Computes daily ROI summary from entries and winners
 * 
 * @param entries - Array of daily race entries
 * @param winners - Array of daily race winners
 * @param betAmount - Bet amount per entry (default: 2.0)
 * @returns Daily ROI summary
 */
export function computeDailyRoiSummary(
  entries: DailyRaceEntryRecord[],
  winners: DailyRaceWinnerRecord[],
  betAmount: number = 2.0
): DailyRoiSummary {
  // Handle empty case
  if (entries.length === 0) {
    return {
      totalBets: 0,
      totalWins: 0,
      winRatePct: 0,
      totalBetAmount: 0,
      totalPayout: 0,
      netProfit: 0,
      roiPct: 0,
    };
  }

  // Create winner lookup map by race_id
  const winnerMap = new Map<string, DailyRaceWinnerRecord>();
  winners.forEach((winner) => {
    winnerMap.set(winner.race_id, winner);
  });

  // Calculate wins and payouts
  let totalWins = 0;
  let totalPayout = 0;

  entries.forEach((entry) => {
    const winner = winnerMap.get(entry.race_id);
    if (winner && winner.winning_horse_number === entry.horse_number) {
      // This entry won
      totalWins++;
      // Add payout (treat null/undefined as 0)
      const payout = winner.winning_payout_2_dollar ?? 0;
      totalPayout += payout;
    }
  });

  const totalBets = entries.length;
  const totalBetAmount = totalBets * betAmount;
  const winRatePct = totalBets > 0 ? (totalWins / totalBets) * 100 : 0;
  const netProfit = totalPayout - totalBetAmount;
  const roiPct = totalBetAmount > 0 ? (netProfit / totalBetAmount) * 100 : 0;

  return {
    totalBets,
    totalWins,
    winRatePct,
    totalBetAmount,
    totalPayout,
    netProfit,
    roiPct,
  };
}

