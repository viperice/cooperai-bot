import { NextRequest, NextResponse } from 'next/server';
import { getUserFromSession, canUpload } from '@/lib/auth';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// GET /api/documents - List all documents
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

    const url = new URL(req.url);
    const category = url.searchParams.get('category');
    const search = url.searchParams.get('search');
    const page = parseInt(url.searchParams.get('page') || '1');
    const limit = parseInt(url.searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    let query = sql`
      SELECT 
        d.id,
        d.title,
        d.source,
        d.bytes,
        d.created_at,
        d.updated_at,
        d.uploaded_by,
        d.category,
        d.tags,
        d.description,
        d.is_active,
        d.author,
        d.expiry_date,
        d.version,
        d.access_level,
        dc.name as category_name,
        dc.color as category_color,
        COUNT(dc_chunks.id) as chunk_count
      FROM documents d
      LEFT JOIN document_categories dc ON d.category = dc.name
      LEFT JOIN doc_chunks dc_chunks ON d.id = dc_chunks.document_id
      WHERE d.is_active = true
    `;

    const params: any[] = [];
    let paramIndex = 1;

    if (category) {
      query = sql`${query} AND d.category = ${category}`;
    }

    if (search) {
      query = sql`${query} AND (
        d.title ILIKE ${`%${search}%`} OR 
        d.description ILIKE ${`%${search}%`} OR 
        d.tags::text ILIKE ${`%${search}%`}
      )`;
    }

    query = sql`${query} GROUP BY d.id, dc.name, dc.color ORDER BY d.updated_at DESC LIMIT ${limit} OFFSET ${offset}`;

    const documents = await query;

    // Get total count for pagination
    let countQuery = sql`
      SELECT COUNT(*) as total
      FROM documents d
      WHERE d.is_active = true
    `;

    if (category) {
      countQuery = sql`${countQuery} AND d.category = ${category}`;
    }

    if (search) {
      countQuery = sql`${countQuery} AND (
        d.title ILIKE ${`%${search}%`} OR 
        d.description ILIKE ${`%${search}%`} OR 
        d.tags::text ILIKE ${`%${search}%`}
      )`;
    }

    const [{ total }] = await countQuery;

    return NextResponse.json({
      documents,
      pagination: {
        page,
        limit,
        total: parseInt(total),
        pages: Math.ceil(parseInt(total) / limit)
      }
    });
  } catch (error: any) {
    console.error('Documents list error:', error);
    return NextResponse.json({ error: 'Failed to fetch documents' }, { status: 500 });
  }
}

// POST /api/documents - Create a new document (used for updating existing documents)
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
      return NextResponse.json({ error: 'Upload permission denied. Staff access required.' }, { status: 403 });
    }

    const body = await req.json();
    const { id, title, description, category, tags } = body;

    if (!id) {
      return NextResponse.json({ error: 'Document ID is required' }, { status: 400 });
    }

    const updated = await sql`
      UPDATE documents 
      SET 
        title = ${title || null},
        description = ${description || null},
        category = ${category || null},
        tags = ${tags || null},
        updated_at = now()
      WHERE id = ${id}
      RETURNING *
    `;

    if (updated.length === 0) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    return NextResponse.json({ document: updated[0] });
  } catch (error: any) {
    console.error('Document update error:', error);
    return NextResponse.json({ error: 'Failed to update document' }, { status: 500 });
  }
}
