import { NextRequest, NextResponse } from 'next/server';
import { getUserFromSession, createSession } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { sessionId, userData } = await req.json();

    if (!sessionId) {
      return NextResponse.json({ error: 'No session ID provided' }, { status: 400 });
    }

    let user = getUserFromSession(sessionId);
    
    // In development, if session not found in memory but we have userData, restore it
    if (!user && userData && process.env.NODE_ENV === 'development') {
      const { sessionId: newSessionId, user: restoredUser } = createSession(userData.role, userData.name);
      user = restoredUser;
      return NextResponse.json({ 
        success: true, 
        user, 
        sessionId: newSessionId,
        message: 'Session restored' 
      });
    }

    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    return NextResponse.json({ 
      success: true, 
      user,
      message: 'Session valid' 
    });

  } catch (error: any) {
    console.error('Session verification error:', error);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}

