import { backendClient } from '@/src/services/heatseaker/backendClient';
import { NextResponse } from 'next/server';

/**
 * GET /api/heatseaker/health
 * 
 * Public passthrough to backend health check
 */
export async function GET() {
  try {
    const health = await backendClient.getHealth();
    return NextResponse.json(health);
  } catch (error) {
    console.error('Health check failed:', error);
    return NextResponse.json(
      { status: 'DOWN', message: 'Health check failed' },
      { status: 500 }
    );
  }
}

