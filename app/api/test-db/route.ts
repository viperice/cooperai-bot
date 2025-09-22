import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET() {
  try {
    // Test database connection
    const conversations = await sql`
      SELECT id, title, user_type, created_at FROM conversations 
      ORDER BY created_at DESC 
      LIMIT 5
    `;
    
    const messages = await sql`
      SELECT id, conversation_id, role, content, created_at FROM messages 
      ORDER BY created_at DESC 
      LIMIT 10
    `;
    
    return NextResponse.json({ 
      conversations: conversations,
      messages: messages,
      conversationCount: conversations.length,
      messageCount: messages.length
    });
  } catch (error: any) {
    console.error('Database test error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
