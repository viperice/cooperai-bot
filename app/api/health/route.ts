import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { openai } from '@/lib/openai';

export const runtime = 'nodejs';

export async function GET() {
  const info: any = { ok: true, checks: {} };
  try {
    const rows = await sql`select 1 as ok`;
    info.checks.db = rows[0]?.ok === 1 ? 'up' : 'weird';
  } catch (e:any) {
    info.ok = false;
    info.checks.db = `down: ${e.message}`;
  }

  try {
    // tiny ping to verify key & auth
    await openai.models.list();
    info.checks.openai = 'up';
  } catch (e:any) {
    info.ok = false;
    info.checks.openai = `down: ${e.message}`;
  }

  return NextResponse.json(info, { status: info.ok ? 200 : 500 });
}
