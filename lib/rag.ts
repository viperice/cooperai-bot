// lib/rag.ts
import { sql } from './db';
import { openai } from './openai';

const EMBEDDING_MODEL = 'text-embedding-3-small'; // 1536 dims (matches vector(1536))

export async function embedMany(rows: { document_id: string; chunk_index: number; content: string }[]) {
  if (!rows.length) return;

  // You can batch if you like; small batches keep memory predictable.
  const BATCH = 64;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);

    const resp = await openai.embeddings.create({
      model: EMBEDDING_MODEL,
      input: batch.map(r => r.content),
    });

    // Insert each embedding
    for (let j = 0; j < batch.length; j++) {
      const r = batch[j];
      const emb = resp.data[j].embedding;
      // Format embedding as string for PostgreSQL vector type
      const embeddingStr = `[${emb.join(',')}]`;
      await sql`
        INSERT INTO doc_chunks (document_id, chunk_index, content, embedding)
        VALUES (${r.document_id}::uuid, ${r.chunk_index}, ${r.content}, ${embeddingStr}::vector)
      `;
    }
  }
}

export async function searchSimilar(query: string, k = 6) {
  const q = await openai.embeddings.create({
    model: EMBEDDING_MODEL,
    input: query,
  });
  const v = q.data[0].embedding;
  // Format embedding as string for PostgreSQL vector type
  const embeddingStr = `[${v.join(',')}]`;

  return sql`
    SELECT content, (embedding <=> ${embeddingStr}::vector) AS dist
    FROM doc_chunks
    ORDER BY embedding <=> ${embeddingStr}::vector
    LIMIT ${k}
  `;
}

// Hybrid retrieval: vector first, then keyword fallback (ILIKE) if needed
export async function searchHybrid(query: string, k = 10) {
  // Vector search
  let vectorResults: any[] = [];
  try {
    vectorResults = await searchSimilar(query, k);
  } catch (e) {
    vectorResults = [];
  }

  // Decide if we need fallback: short query, has numbers/specials, or too few results
  const needsFallback =
    vectorResults.length < Math.min(3, k) || /(^|\s)([A-Z]{2,}|\d{2,})(\s|$)/.test(query) || query.trim().length < 6;

  if (!needsFallback) return vectorResults;

  // Build simple keyword pattern(s)
  const terms = Array.from(
    new Set(
      query
        .split(/[^\p{L}\p{N}]+/u)
        .map(t => t.trim())
        .filter(t => t.length > 0)
    )
  );

  if (terms.length === 0) return vectorResults;

  // Fallback ILIKE search: any term matches
  const like = (t: string) => `%${t}%`;
  const whereClauses = terms.map((_t, i) => sql`content ILIKE ${like(terms[i])}`);
  const where = whereClauses.length
    ? whereClauses.reduce((acc, clause, idx) => (idx === 0 ? clause : sql`${acc} OR ${clause}`))
    : sql`TRUE`;

  const keywordResults = await sql`
    SELECT content, 0.0 AS dist
    FROM doc_chunks
    WHERE ${where}
    LIMIT ${k}
  `;

  // Merge: dedupe by content string, prefer vector results (lower dist)
  const merged: Record<string, { content: string; dist: number }> = {};
  for (const r of vectorResults as any[]) merged[r.content] = { content: r.content, dist: Number(r.dist) };
  for (const r of keywordResults as any[]) {
    if (!merged[r.content]) merged[r.content] = { content: r.content, dist: Number(r.dist) };
  }
  return Object.values(merged)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, k);
}
