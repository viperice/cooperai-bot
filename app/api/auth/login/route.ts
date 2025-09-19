import { NextRequest, NextResponse } from 'next/server';
import { createSession, validateStaffCredentials, createSessionToken } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { username, password, role } = await req.json();

    // Handle staff login
    if (role === 'staff') {
      if (!validateStaffCredentials(username, password)) {
        return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
      }
      
      // In production, use session tokens; in development, use in-memory sessions
      if (process.env.NODE_ENV === 'production') {
        const sessionToken = createSessionToken('staff', username);
        const user = { id: 'staff', role: 'staff' as const, name: username };
        
        return NextResponse.json({ 
          success: true, 
          sessionId: sessionToken, 
          user,
          message: 'Staff login successful' 
        });
      } else {
        const { sessionId, user } = createSession('staff', username);
        
        return NextResponse.json({ 
          success: true, 
          sessionId, 
          user,
          message: 'Staff login successful' 
        });
      }
    }

    // Handle guest login (no credentials required)
    if (role === 'guest') {
      // In production, use session tokens; in development, use in-memory sessions
      if (process.env.NODE_ENV === 'production') {
        const sessionToken = createSessionToken('guest');
        const user = { id: 'guest', role: 'guest' as const, name: 'Guest User' };
        
        return NextResponse.json({ 
          success: true, 
          sessionId: sessionToken, 
          user,
          message: 'Guest access granted' 
        });
      } else {
        const { sessionId, user } = createSession('guest');
        
        return NextResponse.json({ 
          success: true, 
          sessionId, 
          user,
          message: 'Guest access granted' 
        });
      }
    }

    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });

  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}

