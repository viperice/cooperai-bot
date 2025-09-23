import { NextRequest, NextResponse } from 'next/server';
import { getUserFromSession, canUpload } from '@/lib/auth';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// GET /api/documents/categories - List all categories
export async function GET(req: NextRequest) {
  try {
    const sessionId = req.headers.get('x-session-id');
    if (!sessionId) {
      return NextResponse.json({ error: 'No session ID provided' }, { status: 401 });
    }

    const user = getUserFromSession(sessionId);
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    const categories = await sql`
      SELECT 
        dc.*,
        COUNT(d.id) as document_count
      FROM document_categories dc
      LEFT JOIN documents d ON dc.name = d.category AND d.is_active = true
      GROUP BY dc.id, dc.name, dc.description, dc.color, dc.created_at
      ORDER BY dc.name
    `;

    return NextResponse.json({ categories });
  } catch (error: any) {
    console.error('Categories fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch categories' }, { status: 500 });
  }
}

// POST /api/documents/categories - Create a new category
export async function POST(req: NextRequest) {
  try {
    const sessionId = req.headers.get('x-session-id');
    if (!sessionId) {
      return NextResponse.json({ error: 'No session ID provided' }, { status: 401 });
    }

    const user = getUserFromSession(sessionId);
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    if (!canUpload(user)) {
      return NextResponse.json({ error: 'Permission denied. Staff access required.' }, { status: 403 });
    }

    const body = await req.json();
    const { name, description, color } = body;

    if (!name) {
      return NextResponse.json({ error: 'Category name is required' }, { status: 400 });
    }

    const [category] = await sql`
      INSERT INTO document_categories (name, description, color)
      VALUES (${name}, ${description || null}, ${color || '#3B82F6'})
      RETURNING *
    `;

    return NextResponse.json({ category });
  } catch (error: any) {
    console.error('Category creation error:', error);
    if (error.code === '23505') { // Unique constraint violation
      return NextResponse.json({ error: 'Category name already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Failed to create category' }, { status: 500 });
  }
}
