import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'hospitality-saas',
      framework: 'nextjs-app-router',
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
