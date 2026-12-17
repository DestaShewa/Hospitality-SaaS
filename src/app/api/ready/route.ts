import { NextResponse } from 'next/server';
import { getPrismaClient } from '@/lib/db/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await getPrismaClient().$queryRaw`SELECT 1`;
  } catch (error) {
    console.error('Database readiness check failed.', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return NextResponse.json(
      {
        status: 'unavailable',
        service: 'hospitality-saas',
        checks: { database: 'unavailable' },
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: { 'Cache-Control': 'no-store' },
      }
    );
  }

  return NextResponse.json(
    {
      status: 'ready',
      service: 'hospitality-saas',
      checks: { database: 'ok' },
      timestamp: new Date().toISOString(),
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
