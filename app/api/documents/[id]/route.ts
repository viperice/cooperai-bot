import { NextRequest, NextResponse } from 'next/server';
import { getUserFromSession, canUpload } from '@/lib/auth';
import { sql } from '@/lib/db';

export const runtime = 'nodejs';

// GET /api/documents/[id] - Get a specific document
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const sessionId = req.headers.get('x-session-id');
    if (!sessionId) {
      return NextResponse.json({ error: 'No session ID provided' }, { status: 401 });
    }

    const user = getUserFromSession(sessionId);
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    const [document] = await sql`
      SELECT 
        d.*,
        dc.name as category_name,
        dc.color as category_color,
        COUNT(dc_chunks.id) as chunk_count
      FROM documents d
      LEFT JOIN document_categories dc ON d.category = dc.name
      LEFT JOIN doc_chunks dc_chunks ON d.id = dc_chunks.document_id
      WHERE d.id = ${params.id} AND d.is_active = true
      GROUP BY d.id, dc.name, dc.color
    `;

    if (!document) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    return NextResponse.json({ document });
  } catch (error: any) {
    console.error('Document fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch document' }, { status: 500 });
  }
}

// DELETE /api/documents/[id] - Delete a document
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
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
      return NextResponse.json({ error: 'Delete permission denied. Staff access required.' }, { status: 403 });
    }

    // Soft delete by setting is_active to false
    const deleted = await sql`
      UPDATE documents 
      SET is_active = false, updated_at = now()
      WHERE id = ${params.id}
      RETURNING id, title
    `;

    if (deleted.length === 0) {
      return NextResponse.json({ error: 'Document not found' }, { status: 404 });
    }

    return NextResponse.json({ 
      message: 'Document deleted successfully',
      document: deleted[0]
    });
  } catch (error: any) {
    console.error('Document delete error:', error);
    return NextResponse.json({ error: 'Failed to delete document' }, { status: 500 });
  }
}
