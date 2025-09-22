import { NextRequest, NextResponse } from 'next/server';
import { openai } from '@/lib/openai';
import { searchHybrid } from '@/lib/rag';
import { sql } from '@/lib/db';

const SYSTEM = `
You are Cooper, a knowledgeable assistant for Cooper Cricket.
Ask structured follow-ups when recommending bats:
- Age, Height, Playing level, Shot strengths, Turf or synthetic, Build type, Preferred pickup feel.
Use retrieved context when helpful. Be concise, friendly, and trustworthy. If unsure, say what you need next.

CRITICAL: When document content is provided in the system message, you MUST use it to answer questions. Do NOT say you cannot access files or documents. Always reference the provided content in your responses.
`;

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { messages, conversationId, userType = 'guest' } = (await req.json()) as {
      messages: { role: 'user'|'assistant'|'system'; content: string }[];
      conversationId?: string;
      userType?: string;
    };
    const userMsg = messages?.at(-1)?.content ?? '';

    // Create or get conversation
    let convId = conversationId;
    if (!convId) {
      const newConv = await sql`
        INSERT INTO conversations (title, user_type, session_id)
        VALUES (${userMsg.substring(0, 100)}, ${userType}, ${req.headers.get('x-session-id') || 'unknown'})
        RETURNING id
      `;
      convId = newConv[0].id;
    }

    // Store user message
    if (convId) {
      await sql`
        INSERT INTO messages (conversation_id, role, content)
        VALUES (${convId}, 'user', ${userMsg})
      `;
    }

    let context = '';
    try {
      // RAG can fail if DB is down or empty — catch and continue
      console.log('Searching for:', userMsg);
      const top = await searchHybrid(userMsg, 10);
      console.log('Search results:', top);
      context = Array.isArray(top) ? top.map((t:any)=>`Document content: ${t.content}`).join('\n\n') : '';
      console.log('Context length:', context.length);
      console.log('Context preview:', context.substring(0, 200));
    } catch (error) {
      console.error('Search error:', error);
      // no-op: fall back to pure LLM
    }

    // Modify the last user message to include context if available
    const modifiedMessages = Array.isArray(messages) ? [...messages] : [];
    if (context && modifiedMessages.length > 0) {
      const lastMessage = modifiedMessages[modifiedMessages.length - 1];
      if (lastMessage.role === 'user') {
        lastMessage.content = `Context from uploaded documents:\n${context}\n\nUser question: ${lastMessage.content}`;
      }
    }

    const resp = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        { role: 'system', content: SYSTEM },
        ...modifiedMessages,
      ],
    });

    const assistantResponse = resp.choices[0].message?.content ?? '(no content)';

    // Store assistant message
    if (convId) {
      await sql`
        INSERT INTO messages (conversation_id, role, content)
        VALUES (${convId}, 'assistant', ${assistantResponse})
      `;
    }

    return NextResponse.json({ 
      content: assistantResponse,
      conversationId: convId 
    });
  } catch (e:any) {
    console.error('CHAT ERROR:', e);
    return NextResponse.json(
      { error: e?.message || 'Chat failed' },
      { status: 500 }
    );
  }
}
