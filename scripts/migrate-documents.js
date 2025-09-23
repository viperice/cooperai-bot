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

async function migrateDocuments() {
  try {
    console.log('🔄 Migrating existing documents...');
    
    // Update existing documents to have default values for new columns
    const result = await sql`
      UPDATE documents 
      SET 
        updated_at = created_at,
        is_active = true,
        uploaded_by = 'System Migration'
      WHERE updated_at IS NULL OR is_active IS NULL OR uploaded_by IS NULL
    `;
    
    console.log(`✅ Updated ${result.count} documents with default values`);
    
    // Check if we have any documents without categories
    const uncategorized = await sql`
      SELECT COUNT(*) as count 
      FROM documents 
      WHERE category IS NULL AND is_active = true
    `;
    
    console.log(`📊 Found ${uncategorized[0].count} uncategorized documents`);
    
    console.log('✅ Document migration completed successfully');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

migrateDocuments();
