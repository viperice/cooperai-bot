# Cooper AI — Phase 1 (Next.js + RAG, no Shopify)

ChatGPT-style app with PDF upload → chunk → embeddings (pgvector) → retrieval-augmented answers.

## Quick start

1) **Clone**
```bash
git clone <your-fork-or-local-path> cooper-ai
cd cooper-ai
```

2) **Env**
Create `.env.local` in the project root:
```
OPENAI_API_KEY=sk-...
DATABASE_URL=postgresql://USER:PASS@HOST:PORT/DB?sslmode=require
```

> If using **Supabase Postgres**, use the full **connection string** from the Supabase dashboard (not the anon key).

3) **Install**
```bash
pnpm i
```

4) **DB: enable pgvector + apply schema**
- In your DB, run:
  ```sql
  CREATE EXTENSION IF NOT EXISTS vector;
  ```
- Then:
  ```bash
  pnpm run db:apply
  ```

5) **Run**
```bash
pnpm dev
# open http://localhost:3000/chat
# upload a PDF from your knowledge domains, then ask questions
```

## Notes
- This is **Phase 1** (no Shopify). Phase 2 will add Shopify tools.
- The `/api/upload` route parses PDFs, chunks text, embeds with `text-embedding-3-large`, and stores in `doc_chunks`.
- The `/api/chat` route retrieves top chunks and answers with `gpt-4o-mini`.
- Keep Admin/API keys server-side only. Do not expose them in client code.
- If you accidentally leaked keys, **rotate them** in your provider dashboards.
