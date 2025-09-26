import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, AuthenticatedRequest } from '@/lib/middleware';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// Get all users (admin only)
async function handleGetUsers(req: AuthenticatedRequest) {
  try {
    const users = await sql`
      SELECT 
        id,
        username,
        role,
        name,
        email,
        is_active,
        created_at,
        updated_at
      FROM user_roles
      ORDER BY created_at DESC
    `;

    return NextResponse.json({ users });
  } catch (error: any) {
    console.error('Get users error:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

// Create a new user (admin only)
async function handleCreateUser(req: AuthenticatedRequest) {
  try {
    const { username, role, name, email, password } = await req.json();

    if (!username || !role || !password) {
      return NextResponse.json({ error: 'Username, role, and password are required' }, { status: 400 });
    }

    if (!['admin', 'trainer', 'guest'].includes(role)) {
      return NextResponse.json({ error: 'Invalid role. Must be admin, trainer, or guest' }, { status: 400 });
    }

    // Check if username already exists
    const existingUser = await sql`
      SELECT id FROM user_roles WHERE username = ${username}
    `;

    if (existingUser.length > 0) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
    }

    // In production, hash the password properly
    const passwordHash = password; // TODO: Use proper password hashing

    const newUser = await sql`
      INSERT INTO user_roles (username, role, name, email, password_hash)
      VALUES (${username}, ${role}, ${name || null}, ${email || null}, ${passwordHash})
      RETURNING id, username, role, name, email, is_active, created_at
    `;

    return NextResponse.json({ 
      success: true, 
      user: newUser[0],
      message: 'User created successfully' 
    });
  } catch (error: any) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}

// Export the middleware-wrapped handlers
export const GET = requireAdmin(handleGetUsers);
export const POST = requireAdmin(handleCreateUser);

