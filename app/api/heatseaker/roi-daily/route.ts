import { backendClient } from '@/src/services/heatseaker/backendClient';
import { computeDailyRoiSummary } from '@/src/services/heatseaker/roiMath';
import { ApiError } from '@/src/lib/errors';
import { isValidDateFormat, safeNumber } from '@/src/lib/format';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/heatseaker/roi-daily?date=YYYY-MM-DD&trackCode=AQU?&betAmount=2?
 * 
 * Derived endpoint that:
 * - Fetches entries and winners in parallel
 * - Computes ROI summary
 * - Returns aggregated results
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const date = searchParams.get('date');
    const trackCode = searchParams.get('trackCode') || undefined;
    const betAmountParam = searchParams.get('betAmount');

    // Validate date parameter
    if (!date) {
      return NextResponse.json(
        { success: false, message: "Missing required query parameter: 'date'" },
        { status: 400 }
      );
    }

    if (!isValidDateFormat(date)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid date format. Expected YYYY-MM-DD",
        },
        { status: 400 }
      );
    }

    // Validate betAmount (optional, default 2.0)
    const betAmount = betAmountParam
      ? safeNumber(betAmountParam)
      : 2.0;

    if (betAmount === null || betAmount <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid betAmount. Must be a positive number",
        },
        { status: 400 }
      );
    }

    // Fetch entries and winners in parallel
    const [entriesResponse, winnersResponse] = await Promise.all([
      backendClient.getDailyEntries({ date, trackCode }),
      backendClient.getDailyWinners({ date, trackCode }),
    ]);

    // Compute ROI summary
    const summary = computeDailyRoiSummary(
      entriesResponse.entries,
      winnersResponse.winners,
      betAmount
    );

    return NextResponse.json({
      success: true,
      date,
      trackCode: trackCode || null,
      betAmount,
      summary,
      entriesCount: entriesResponse.entries.length,
      winnersCount: winnersResponse.winners.length,
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.status }
      );
    }

    console.error('Failed to compute daily ROI:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}

