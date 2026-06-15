import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'hukukos-web',
    timestamp: new Date().toISOString(),
  });
}
