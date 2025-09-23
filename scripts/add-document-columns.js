require('dotenv').config({ path: '.env.local' });
const postgres = require('postgres');

function fromEnv() {
  const url = process.env.DATABASE_URL;
  if (url) {
    return postgres(url, { prepare: true, ssl: { rejectUnauthorized: false } });
  }
  const cfg = {
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE,
    username: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    ssl: { rejectUnauthorized: false },
  };
  if (!cfg.host || !cfg.database || !cfg.username || !cfg.password) {
    throw new Error(
      'DB env missing. Set DATABASE_URL OR PGHOST/PGPORT/PGDATABASE/PGUSER/PGPASSWORD in .env.local'
    );
  }
  return postgres(cfg);
}

const sql = fromEnv();

async function addDocumentColumns() {
  try {
    console.log('🔄 Adding new columns to documents table...');
    
    // Add new columns to documents table
    await sql`
      ALTER TABLE documents 
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now(),
      ADD COLUMN IF NOT EXISTS uploaded_by TEXT,
      ADD COLUMN IF NOT EXISTS category TEXT,
      ADD COLUMN IF NOT EXISTS tags TEXT[],
      ADD COLUMN IF NOT EXISTS description TEXT,
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE
    `;
    
    console.log('✅ Added new columns to documents table');
    
    // Update existing documents with default values
    const result = await sql`
      UPDATE documents 
      SET 
        updated_at = created_at,
        is_active = true,
        uploaded_by = 'System Migration'
      WHERE updated_at IS NULL OR is_active IS NULL OR uploaded_by IS NULL
    `;
    
    console.log(`✅ Updated ${result.count} existing documents with default values`);
    
    console.log('✅ Document columns migration completed successfully');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

addDocumentColumns();
