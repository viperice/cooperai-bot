import { NextRequest, NextResponse } from 'next/server';
import { getUserFromSession, canUpload, createSession, validateSessionFromToken } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    // Check authentication and permissions
    const sessionId = req.headers.get('x-session-id');
    if (!sessionId) {
      return NextResponse.json({ error: 'No session ID provided' }, { status: 401 });
    }

    let user = getUserFromSession(sessionId);
    let restoredSessionId: string | null = null;
    
    // In production, try to validate session from token
    if (!user && process.env.NODE_ENV === 'production') {
      user = validateSessionFromToken(sessionId);
    }
    
    // In development, if session not found, try to restore from client data
    if (!user && process.env.NODE_ENV === 'development') {
      try {
        const form = await req.clone().formData();
        const userDataStr = form.get('userData') as string;
        if (userDataStr) {
          const userData = JSON.parse(userDataStr);
          const { sessionId: newSessionId, user: restoredUser } = createSession(userData.role, userData.name);
          user = restoredUser;
          restoredSessionId = newSessionId;
          // Continue with the upload using the restored session
        }
      } catch (e) {
        // If we can't parse the userData, continue with normal flow
      }
    }
    
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    if (!canUpload(user)) {
      return NextResponse.json({ error: 'Upload permission denied. Staff access required.' }, { status: 403 });
    }

    // Import dependencies dynamically to avoid import-time errors
    const { sql } = await import('@/lib/db');
    const { chunkText } = await import('@/lib/chunk');
    const { embedMany } = await import('@/lib/rag');

    let filename = 'upload.pdf';
    let buf: Buffer | null = null;
    let file: File | null = null;

    // Try the usual FormData path first (works in some runtimes)
    let category = '';
    let description = '';
    let tags = '';
    let author = '';
    let expiryDate = '';
    let version = '';
    let accessLevel = 'staff';
    
    try {
      const form = await req.formData();
      file = form.get('file') as File | null;
      category = form.get('category') as string || '';
      description = form.get('description') as string || '';
      tags = form.get('tags') as string || '';
      author = form.get('author') as string || '';
      expiryDate = form.get('expiryDate') as string || '';
      version = form.get('version') as string || '';
      accessLevel = form.get('accessLevel') as string || 'staff';
      
      if (file) {
        filename = file.name || filename;
        // Check for supported file types
        const supportedTypes = [
          'application/pdf',
          'text/plain',
          'text/markdown',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/rtf'
        ];
        if (file.type && !supportedTypes.includes(file.type)) {
          return NextResponse.json({ error: 'Unsupported file type. Supported: PDF, TXT, MD, DOCX, RTF' }, { status: 400 });
        }
        if (file.size && file.size > 20 * 1024 * 1024) {
          return NextResponse.json({ error: 'Max 20MB' }, { status: 400 });
        }
        buf = Buffer.from(await file.arrayBuffer());
      }
    } catch (e) {
      // formData may throw in node runtime; we'll fallback to JSON below
    }

    // Fallback: accept JSON { filename, data } where data is base64-encoded file
    if (!buf) {
      try {
        const json = await req.json();
        if (json?.data) {
          filename = json.filename || filename;
          buf = Buffer.from(json.data, 'base64');
          if (buf.length > 20 * 1024 * 1024) {
            return NextResponse.json({ error: 'Max 20MB' }, { status: 400 });
          }
        }
      } catch (e) {
        // ignore - will return error below
      }
    }

    if (!buf) {
      return NextResponse.json({ error: 'No file' }, { status: 400 });
    }

    // Parse document based on file type
    let text = '';
    let fileType = file?.type || 'application/pdf'; // fallback to PDF for JSON uploads
    
    // For JSON uploads, try to detect file type from filename
    if (!file && filename) {
      const ext = filename.split('.').pop()?.toLowerCase();
      if (ext === 'txt') fileType = 'text/plain';
      else if (ext === 'md') fileType = 'text/markdown';
      else if (ext === 'docx') fileType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      else if (ext === 'rtf') fileType = 'application/rtf';
      else fileType = 'application/pdf'; // default fallback
    }
    
    // Helper: normalize text (strip odd glyphs, normalize spaces)
    const normalize = (s: string) =>
      s
        .normalize('NFKC')
        .replace(/[\u2000-\u206F\u2190-\u21FF\u2200-\u27BF\u2460-\u24FF\u25A0-\u25FF\u2600-\u26FF\u2700-\u27BF]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (fileType === 'application/pdf') {
      const pdfParse = await import('pdf-parse');
      const meta = await pdfParse.default(buf);
      text = normalize(meta.text || '');
    } else if (fileType === 'text/plain' || fileType === 'text/markdown') {
      text = normalize(buf.toString('utf-8'));
    } else if (fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer: buf });
      text = normalize(result.value || '');
    } else if (fileType === 'application/rtf') {
      // For RTF files, we'll extract plain text by removing RTF formatting
      // This is a simple approach - for better RTF parsing, you'd need a more robust library
      text = normalize(
        buf.toString('utf-8')
        .replace(/\\[a-z]+\d*\s?/g, '') // Remove RTF commands
        .replace(/[{}]/g, '') // Remove braces
      );
    } else {
      return NextResponse.json({ error: 'Unsupported file type' }, { status: 400 });
    }

    // Determine source type from file extension or MIME type
    const getSourceType = (filename: string, fileType: string) => {
      if (fileType === 'application/pdf') return 'pdf';
      if (fileType === 'text/plain') return 'txt';
      if (fileType === 'text/markdown') return 'md';
      if (fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
      if (fileType === 'application/rtf') return 'rtf';
      
      // Fallback to file extension
      const ext = filename.split('.').pop()?.toLowerCase();
      return ext || 'unknown';
    };
    
    const sourceType = getSourceType(filename, fileType);
    
    // Parse tags from comma-separated string
    const tagsArray = tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag) : null;
    
    // Parse expiry date
    const expiryDateParsed = expiryDate ? new Date(expiryDate) : null;
    
    // Ensure all values are properly typed
    const categoryValue = category || null;
    const descriptionValue = description || null;
    const tagsValue = tagsArray || null;
    const authorValue = author || null;
    const versionValue = version || null;
    const uploadedByValue = user.name || 'Unknown';
    
    const inserted = await sql`
      INSERT INTO documents (
        title, source, bytes, uploaded_by, category, description, tags, 
        author, expiry_date, version, access_level
      ) 
      VALUES (
        ${filename}, ${sourceType}, ${buf.length}, ${uploadedByValue}, 
        ${categoryValue}, ${descriptionValue}, ${tagsValue},
        ${authorValue}, ${expiryDateParsed}, ${versionValue}, ${accessLevel}
      )
      RETURNING id
    `;
    const docId = inserted[0].id as string;

    const chunks = chunkText(text);
    const rows = chunks.map((content, i) => ({ document_id: docId, chunk_index: i, content }));
    await embedMany(rows);

    const response: any = { ok: true, documentId: docId, chunks: rows.length };
    
    // If we restored a session, include the new session ID
    if (restoredSessionId) {
      response.sessionId = restoredSessionId;
    }
    
    return NextResponse.json(response);
  } catch (error: any) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Upload failed', details: error?.message || 'Unknown error' }, { status: 500 });
  }
}

