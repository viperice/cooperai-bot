import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// Get conversation details with messages and feedback
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get('id');

    if (!conversationId) {
      return NextResponse.json({ error: 'Conversation ID required' }, { status: 400 });
    }

    // Get conversation details
    const conversation = await sql`
      SELECT * FROM conversations WHERE id = ${conversationId}
    `;

    if (conversation.length === 0) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    // Get messages first
    const messages = await sql`
      SELECT 
        id,
        conversation_id,
        role,
        content,
        created_at
      FROM messages 
      WHERE conversation_id = ${conversationId}
      ORDER BY created_at ASC
    `;

    // Get feedback separately
    const feedback = await sql`
      SELECT 
        message_id,
        tag as feedback_tag,
        note as feedback_note,
        staff_reviewer,
        created_at as feedback_created_at
      FROM feedback 
      WHERE message_id IN (${messages.map(m => m.id)})
    `;

    // Combine messages with feedback
    const messagesWithFeedback = messages.map(message => ({
      ...message,
      feedback_tag: feedback.find(f => f.message_id === message.id)?.feedback_tag,
      feedback_note: feedback.find(f => f.message_id === message.id)?.feedback_note,
      staff_reviewer: feedback.find(f => f.message_id === message.id)?.staff_reviewer,
      feedback_created_at: feedback.find(f => f.message_id === message.id)?.feedback_created_at
    }));

    return NextResponse.json({ 
      conversation: conversation[0], 
      messages: messagesWithFeedback
    });
  } catch (error: any) {
    console.error('Conversation details error:', error);
    return NextResponse.json({ error: 'Failed to fetch conversation' }, { status: 500 });
  }
}
