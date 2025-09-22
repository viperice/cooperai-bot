import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// Get conversation details with messages and feedback
export async function GET(
  req: NextRequest,
  { params }: { params: { conversationId: string } }
) {
  try {
    const { conversationId } = params;

    // Get conversation details
    const conversation = await sql`
      SELECT * FROM conversations WHERE id = ${conversationId}
    `;

    if (conversation.length === 0) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    // Get messages with feedback
    const messages = await sql`
      SELECT 
        m.id,
        m.conversation_id,
        m.role,
        m.content,
        m.created_at,
        f.tag as feedback_tag,
        f.note as feedback_note,
        f.staff_reviewer,
        f.created_at as feedback_created_at
      FROM messages m
      LEFT JOIN feedback f ON m.id = f.message_id
      WHERE m.conversation_id = ${conversationId}
      ORDER BY m.created_at ASC
    `;

    return NextResponse.json({ 
      conversation: conversation[0], 
      messages 
    });
  } catch (error: any) {
    console.error('Conversation details error:', error);
    return NextResponse.json({ error: 'Failed to fetch conversation' }, { status: 500 });
  }
}
