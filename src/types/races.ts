/**
 * Race data types based on BACKEND_API_REFERENCE.md
 */

/**
 * Track information
 */
export interface Track {
  id: number;
  code: string;
  name: string;
  location: string | null;
  created_at?: string;
  updated_at?: string;
}

/**
 * Race entry (from race_entries table)
 */
export interface RaceEntry {
  id?: number;
  race_id: string;
  horse_number: number;
  double?: number | null;
  constant?: number | null;
  p3?: string | null;
  correct_p3?: number | null;
  ml?: number | null;
  live_odds?: number | null;
  sharp_percent?: string | null;
  action?: number | null;
  double_delta?: number | null;
  p3_delta?: number | null;
  x_figure?: number | null;
  will_pay_2?: string | null;
  will_pay?: string | null;
  will_pay_1_p3?: string | null;
  win_pool?: string | null;
  veto_rating?: string | null;
  purse?: string | null;
  race_type?: string | null;
  age?: string | null;
  raw_data?: string | null;
  source_file?: string | null;
  created_at?: string;
  updated_at?: string;
}

/**
 * Daily race entry record (flattened structure from entries/daily endpoint)
 */
export interface DailyRaceEntryRecord {
  race_id: string;
  race_date: string; // YYYY-MM-DD
  race_number: number;
  track_code: string;
  track_name: string;
  horse_number: number;
  double?: number | null;
  constant?: number | null;
  p3?: string | null;
  correct_p3?: number | null;
  ml?: number | null;
  live_odds?: number | null;
  sharp_percent?: string | null;
  action?: number | null;
  double_delta?: number | null;
  p3_delta?: number | null;
  x_figure?: number | null;
  will_pay_2?: string | null;
  will_pay?: string | null;
  will_pay_1_p3?: string | null;
  win_pool?: string | null;
  veto_rating?: string | null;
  purse?: string | null;
  race_type?: string | null;
  age?: string | null;
  raw_data?: string | null;
  source_file?: string | null;
}

/**
 * Race winner (from race_winners table)
 */
export interface RaceWinner {
  id?: number;
  race_id: string;
  winning_horse_number: number;
  winning_payout_2_dollar?: number | null;
  winning_payout_1_p3?: number | null;
  extraction_method?: string | null;
  extraction_confidence?: string | null;
  created_at?: string;
  updated_at?: string;
}

/**
 * Daily race winner record (flattened structure from winners/daily endpoint)
 */
export interface DailyRaceWinnerRecord {
  race_id: string;
  race_date: string; // YYYY-MM-DD
  race_number: number;
  track_code: string;
  track_name: string;
  winning_horse_number: number;
  winning_payout_2_dollar?: number | null;
  winning_payout_1_p3?: number | null;
  extraction_method?: string | null;
  extraction_confidence?: string | null;
}

