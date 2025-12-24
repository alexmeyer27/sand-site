/**
 * ROI calculation types
 */

/**
 * Daily ROI summary
 */
export interface DailyRoiSummary {
  totalBets: number;
  totalWins: number;
  winRatePct: number;
  totalBetAmount: number;
  totalPayout: number;
  netProfit: number;
  roiPct: number;
}

