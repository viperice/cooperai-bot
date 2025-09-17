// scripts/apply-schema.js
require('dotenv').config({ path: '.env.local' });
const fs = require('fs');
const postgres = require('postgres');

const cfg = {
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE,
  username: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl: { rejectUnauthorized: false }
};

for (const k of ['host','database','username','password']) {
  if (!cfg[k]) {
    console.error(`Missing PG config: ${k}. Set PGHOST, PGDATABASE, PGUSER, PGPASSWORD in .env.local`);
    process.exit(1);
  }
}

(async () => {
  const sql = postgres(cfg);
  try {
    const schema = fs.readFileSync('lib/schema.sql', 'utf-8');
    // Split simple statements by semicolon; works for our schema.
    const statements = schema
      .split(/;\s*\n/g)
      .map(s => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      // eslint-disable-next-line no-await-in-loop
      await sql.unsafe(stmt);
    }
    console.log('✅ Schema applied successfully');
    await sql.end();
    process.exit(0);
  } catch (err) {
    console.error('❌ Failed applying schema:', err.message);
    process.exit(1);
  }
})();
