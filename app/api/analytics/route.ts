import { NextRequest, NextResponse } from 'next/server';
import { requireAnalytics, AuthenticatedRequest } from '@/lib/middleware';
import { sql } from '@/lib/db';

async function handleAnalytics(req: AuthenticatedRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const period = searchParams.get('period') || '7d'; // 7d, 30d, 90d
    const type = searchParams.get('type') || 'overview'; // overview, chats, success, gaps

    const now = new Date();
    let startDate: Date;
    
    switch (period) {
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case '90d':
        startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        break;
      default:
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    if (type === 'overview') {
      // Get overview statistics
      const [
        totalChats,
        dailyChats,
        successRate,
        topQueries
      ] = await Promise.all([
        // Total conversations in period
        sql`
          SELECT COUNT(*) as count
          FROM conversations 
          WHERE created_at >= ${startDate}
        `,
        
        // Daily chat counts
        sql`
          SELECT 
            DATE(created_at) as date,
            COUNT(*) as count,
            COUNT(CASE WHEN user_type = 'staff' THEN 1 END) as staff_count,
            COUNT(CASE WHEN user_type = 'guest' THEN 1 END) as guest_count
          FROM conversations 
          WHERE created_at >= ${startDate}
          GROUP BY DATE(created_at)
          ORDER BY date DESC
        `,
        
        // Success rate calculation
        sql`
          WITH feedback_stats AS (
            SELECT 
              f.tag,
              COUNT(*) as count
            FROM feedback f
            JOIN messages m ON f.message_id = m.id
            JOIN conversations c ON m.conversation_id = c.id
            WHERE c.created_at >= ${startDate}
            GROUP BY f.tag
          )
          SELECT 
            COALESCE(SUM(CASE WHEN tag IN ('Perfect', 'Helpful') THEN count END), 0) as positive,
            COALESCE(SUM(CASE WHEN tag IN ('Needs Fix', 'Missed Intent', 'Inaccurate', 'Unhelpful', 'Off-topic') THEN count END), 0) as negative,
            COALESCE(SUM(count), 0) as total
          FROM feedback_stats
        `,
        
        // Top unanswered queries (flagged messages without positive feedback)
        sql`
          SELECT 
            m.content as query,
            COUNT(*) as frequency,
            c.user_type
          FROM messages m
          JOIN conversations c ON m.conversation_id = c.id
          LEFT JOIN feedback f ON f.message_id = m.id AND f.tag IN ('Perfect', 'Helpful')
          WHERE m.role = 'user' 
            AND c.created_at >= ${startDate}
            AND f.id IS NULL
            AND m.content IS NOT NULL
            AND LENGTH(m.content) > 10
          GROUP BY m.content, c.user_type
          HAVING COUNT(*) > 1
          ORDER BY frequency DESC, c.user_type
          LIMIT 10
        `
      ]);

      return NextResponse.json({
        period,
        totalChats: totalChats[0]?.count || 0,
        dailyChats: dailyChats,
        successRate: {
          positive: successRate[0]?.positive || 0,
          negative: successRate[0]?.negative || 0,
          total: successRate[0]?.total || 0,
          percentage: successRate[0]?.total > 0 
            ? Math.round((successRate[0].positive / successRate[0].total) * 100) 
            : 0
        },
        topQueries: topQueries
      });

    } else if (type === 'chats') {
      // Detailed chat analytics
      const weeklyChats = await sql`
        SELECT 
          DATE_TRUNC('week', created_at) as week,
          COUNT(*) as total,
          COUNT(CASE WHEN user_type = 'staff' THEN 1 END) as staff,
          COUNT(CASE WHEN user_type = 'guest' THEN 1 END) as guest
        FROM conversations 
        WHERE created_at >= ${startDate}
        GROUP BY DATE_TRUNC('week', created_at)
        ORDER BY week DESC
      `;

      return NextResponse.json({
        period,
        weeklyChats
      });

    } else if (type === 'success') {
      // Success rate breakdown by feedback type
      const feedbackBreakdown = await sql`
        SELECT 
          f.tag,
          COUNT(*) as count,
          ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 1) as percentage
        FROM feedback f
        JOIN messages m ON f.message_id = m.id
        JOIN conversations c ON m.conversation_id = c.id
        WHERE c.created_at >= ${startDate}
        GROUP BY f.tag
        ORDER BY count DESC
      `;

      return NextResponse.json({
        period,
        feedbackBreakdown
      });

    } else if (type === 'gaps') {
      // Knowledge gaps analysis
      const [unansweredQueries, flaggedMessages] = await Promise.all([
        // Common unanswered queries
        sql`
          SELECT 
            m.content as query,
            COUNT(*) as frequency,
            c.user_type,
            c.created_at
          FROM messages m
          JOIN conversations c ON m.conversation_id = c.id
          LEFT JOIN feedback f ON f.message_id = m.id AND f.tag IN ('Perfect', 'Helpful')
          WHERE m.role = 'user' 
            AND c.created_at >= ${startDate}
            AND f.id IS NULL
            AND m.content IS NOT NULL
            AND LENGTH(m.content) > 15
          GROUP BY m.content, c.user_type, c.created_at
          HAVING COUNT(*) >= 1
          ORDER BY frequency DESC, c.created_at DESC
          LIMIT 20
        `,
        
        // Messages that were flagged for review
        sql`
          SELECT 
            m.content as query,
            m.created_at,
            c.user_type,
            f.tag as feedback_tag,
            f.note as feedback_note
          FROM messages m
          JOIN conversations c ON m.conversation_id = c.id
          JOIN feedback f ON f.message_id = m.id
          WHERE m.role = 'user' 
            AND c.created_at >= ${startDate}
            AND f.tag IN ('Needs Fix', 'Missed Intent', 'Inaccurate', 'Off-topic')
            AND m.content IS NOT NULL
          ORDER BY m.created_at DESC
          LIMIT 20
        `
      ]);

      return NextResponse.json({
        period,
        unansweredQueries,
        flaggedMessages
      });
    }

    return NextResponse.json({ error: 'Invalid type parameter' }, { status: 400 });

  } catch (error) {
    console.error('Analytics API error:', error);
    return NextResponse.json({ error: 'Failed to fetch analytics' }, { status: 500 });
  }
}

// Export the middleware-wrapped handler
export const GET = requireAnalytics(handleAnalytics);

