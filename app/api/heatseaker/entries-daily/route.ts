import { backendClient } from '@/src/services/heatseaker/backendClient';
import { ApiError } from '@/src/lib/errors';
import { isValidDateFormat } from '@/src/lib/format';
import { NextRequest, NextResponse } from 'next/server';

/**
 * GET /api/heatseaker/entries-daily?date=YYYY-MM-DD&trackCode=AQU?
 * 
 * Protected passthrough to backend daily entries endpoint
 * Server injects API key automatically
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const date = searchParams.get('date');
    const trackCode = searchParams.get('trackCode') || undefined;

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

    const response = await backendClient.getDailyEntries({ date, trackCode });
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.status }
      );
    }

    console.error('Failed to fetch daily entries:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}

