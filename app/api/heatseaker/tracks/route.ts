import { backendClient } from '@/src/services/heatseaker/backendClient';
import { ApiError } from '@/src/lib/errors';
import { NextResponse } from 'next/server';

/**
 * GET /api/heatseaker/tracks
 * 
 * Protected passthrough to backend tracks endpoint
 * Server injects API key automatically
 */
export async function GET() {
  try {
    const response = await backendClient.getTracks();
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: error.status }
      );
    }

    console.error('Failed to fetch tracks:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}

