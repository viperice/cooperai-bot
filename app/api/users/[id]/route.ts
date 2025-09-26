import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, AuthenticatedRequest } from '@/lib/middleware';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// Update a user (admin only)
async function handleUpdateUser(req: AuthenticatedRequest) {
  const url = new URL(req.url);
  const pathParts = url.pathname.split('/');
  const userId = pathParts[pathParts.length - 1];
  try {
    const { username, role, name, email, is_active, password } = await req.json();

    if (!['admin', 'trainer', 'guest'].includes(role)) {
      return NextResponse.json({ error: 'Invalid role. Must be admin, trainer, or guest' }, { status: 400 });
    }

    // Check if username already exists (excluding current user)
    if (username) {
      const existingUser = await sql`
        SELECT id FROM user_roles WHERE username = ${username} AND id != ${userId}
      `;

      if (existingUser.length > 0) {
        return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
      }
    }

    // Build update query dynamically
    const updates: any = {
      role,
      name: name || null,
      email: email || null,
      is_active: is_active !== undefined ? is_active : true,
      updated_at: new Date()
    };

    if (username) {
      updates.username = username;
    }

    if (password) {
      // In production, hash the password properly
      updates.password_hash = password; // TODO: Use proper password hashing
    }

    const updatedUser = await sql`
      UPDATE user_roles 
      SET ${sql(updates)}
      WHERE id = ${userId}
      RETURNING id, username, role, name, email, is_active, created_at, updated_at
    `;

    if (updatedUser.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ 
      success: true, 
      user: updatedUser[0],
      message: 'User updated successfully' 
    });
  } catch (error: any) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

// Delete a user (admin only)
async function handleDeleteUser(req: AuthenticatedRequest) {
  const url = new URL(req.url);
  const pathParts = url.pathname.split('/');
  const userId = pathParts[pathParts.length - 1];
  try {

    // Prevent deleting the current admin user
    if (userId === req.user?.id) {
      return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 });
    }

    const deletedUser = await sql`
      DELETE FROM user_roles 
      WHERE id = ${userId}
      RETURNING id, username, role
    `;

    if (deletedUser.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ 
      success: true, 
      message: 'User deleted successfully' 
    });
  } catch (error: any) {
    console.error('Delete user error:', error);
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500 });
  }
}

// Export the middleware-wrapped handlers
export const PUT = requireAdmin(handleUpdateUser);
export const DELETE = requireAdmin(handleDeleteUser);

