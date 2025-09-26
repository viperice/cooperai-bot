import { NextRequest, NextResponse } from 'next/server';
import { createSession, validateStaffCredentials, validateUserCredentials, createSessionToken, UserRole } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { username, password, role } = await req.json();

    // Handle authenticated user login (admin/trainer)
    if (role === 'admin' || role === 'trainer') {
      const validation = validateUserCredentials(username, password);
      if (!validation.valid || validation.role !== role) {
        return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
      }
      
      // In production, use session tokens; in development, use in-memory sessions
      if (process.env.NODE_ENV === 'production') {
        const sessionToken = createSessionToken(role, username);
        const user = { id: role, role: role as UserRole, name: username };
        
        return NextResponse.json({ 
          success: true, 
          sessionId: sessionToken, 
          user,
          message: `${role.charAt(0).toUpperCase() + role.slice(1)} login successful` 
        });
      } else {
        const { sessionId, user } = createSession(role, username);
        
        return NextResponse.json({ 
          success: true, 
          sessionId, 
          user,
          message: `${role.charAt(0).toUpperCase() + role.slice(1)} login successful` 
        });
      }
    }

    // Handle legacy staff login (backward compatibility)
    if (role === 'staff') {
      if (!validateStaffCredentials(username, password)) {
        return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
      }
      
      // Map legacy staff to admin for backward compatibility
      const mappedRole = 'admin' as UserRole;
      
      if (process.env.NODE_ENV === 'production') {
        const sessionToken = createSessionToken(mappedRole, username);
        const user = { id: mappedRole, role: mappedRole, name: username };
        
        return NextResponse.json({ 
          success: true, 
          sessionId: sessionToken, 
          user,
          message: 'Staff login successful (mapped to admin)' 
        });
      } else {
        const { sessionId, user } = createSession(mappedRole, username);
        
        return NextResponse.json({ 
          success: true, 
          sessionId, 
          user,
          message: 'Staff login successful (mapped to admin)' 
        });
      }
    }

    // Handle guest login (no credentials required)
    if (role === 'guest') {
      // In production, use session tokens; in development, use in-memory sessions
      if (process.env.NODE_ENV === 'production') {
        const sessionToken = createSessionToken('guest');
        const user = { id: 'guest', role: 'guest' as UserRole, name: 'Guest User' };
        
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

