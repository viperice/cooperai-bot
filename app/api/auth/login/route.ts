import { NextRequest, NextResponse } from 'next/server';
import { createSession, validateStaffCredentials } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { username, password, role } = await req.json();

    // Handle staff login
    if (role === 'staff') {
      if (!validateStaffCredentials(username, password)) {
        return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
      }
      
      const { sessionId, user } = createSession('staff', username);
      
      return NextResponse.json({ 
        success: true, 
        sessionId, 
        user,
        message: 'Staff login successful' 
      });
    }

    // Handle guest login (no credentials required)
    if (role === 'guest') {
      const { sessionId, user } = createSession('guest');
      
      return NextResponse.json({ 
        success: true, 
        sessionId, 
        user,
        message: 'Guest access granted' 
      });
    }

    return NextResponse.json({ error: 'Invalid role' }, { status: 400 });

  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Login failed' }, { status: 500 });
  }
}

