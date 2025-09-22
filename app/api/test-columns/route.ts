import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET() {
  try {
    // Test if review_status column exists
    const result = await sql`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'messages' AND column_name = 'review_status'
    `;
    
    return NextResponse.json({ 
      reviewStatusColumn: result.length > 0,
      columns: result
    });
  } catch (error: any) {
    console.error('Column test error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
