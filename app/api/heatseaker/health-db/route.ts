import { backendClient } from '@/src/services/heatseaker/backendClient';
import { NextResponse } from 'next/server';

/**
 * GET /api/heatseaker/health-db
 * 
 * Public passthrough to backend database health check
 */
export async function GET() {
  try {
    const health = await backendClient.getHealthDb();
    return NextResponse.json(health);
  } catch (error) {
    console.error('Database health check failed:', error);
    return NextResponse.json(
      { status: 'DOWN', message: 'Database health check failed' },
      { status: 500 }
    );
  }
}

