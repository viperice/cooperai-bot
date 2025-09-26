import { NextRequest, NextResponse } from 'next/server';
import { requireFeedbackReview, AuthenticatedRequest } from '@/lib/middleware';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// Get conversations for review
async function handleGetConversations(req: AuthenticatedRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || 'pending';
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');

    const conversations = await sql`
      SELECT 
        c.id,
        c.title,
        c.user_type,
        c.created_at,
        c.is_reviewed,
        COUNT(m.id) as message_count,
        COUNT(CASE WHEN m.review_status = 'pending' THEN 1 END) as pending_messages,
        COUNT(CASE WHEN m.is_flagged = true THEN 1 END) as flagged_messages
      FROM conversations c
      LEFT JOIN messages m ON c.id = m.conversation_id
      WHERE c.is_reviewed = ${status === 'reviewed'}
      GROUP BY c.id, c.title, c.user_type, c.created_at, c.is_reviewed
      ORDER BY c.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    return NextResponse.json({ conversations });
  } catch (error: any) {
    console.error('Chat review error:', error);
    return NextResponse.json({ error: 'Failed to fetch conversations' }, { status: 500 });
  }
}

// Update conversation review status
async function handleUpdateConversation(req: AuthenticatedRequest) {
  try {
    const { conversationId, action, feedback } = await req.json();

    if (action === 'mark_reviewed') {
      await sql`
        UPDATE conversations 
        SET is_reviewed = true 
        WHERE id = ${conversationId}
      `;
    }

    if (action === 'add_feedback' && feedback) {
      await sql`
        INSERT INTO feedback (message_id, tag, note, staff_reviewer)
        VALUES (${feedback.messageId}, ${feedback.tag}, ${feedback.note}, ${feedback.staffReviewer})
      `;
    }

    if (action === 'update_message_status') {
      const { messageId, status } = feedback;
      await sql`
        UPDATE messages 
        SET review_status = ${status}
        WHERE id = ${messageId}
      `;
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Chat review update error:', error);
    return NextResponse.json({ error: 'Failed to update review' }, { status: 500 });
  }
}

// Export the middleware-wrapped handlers
export const GET = requireFeedbackReview(handleGetConversations);
export const POST = requireFeedbackReview(handleUpdateConversation);
