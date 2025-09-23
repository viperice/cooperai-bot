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

async function addAdvancedMetadata() {
  try {
    console.log('🔄 Adding advanced metadata columns to documents table...');
    
    // Add new metadata columns
    await sql`
      ALTER TABLE documents 
      ADD COLUMN IF NOT EXISTS author TEXT,
      ADD COLUMN IF NOT EXISTS expiry_date DATE,
      ADD COLUMN IF NOT EXISTS version TEXT,
      ADD COLUMN IF NOT EXISTS access_level TEXT DEFAULT 'staff' CHECK (access_level IN ('staff', 'public')),
      ADD COLUMN IF NOT EXISTS file_hash TEXT
    `;
    
    console.log('✅ Added advanced metadata columns');
    
    // Update existing categories with better names
    await sql`
      UPDATE document_categories 
      SET name = 'Product Specs', description = 'Cricket bat specifications, models, and technical details', color = '#10B981'
      WHERE name = 'Bats'
    `;
    
    // Insert new categories
    await sql`
      INSERT INTO document_categories (name, description, color) VALUES 
        ('Training Manuals', 'Staff training materials and procedures', '#3B82F6'),
        ('Sponsorships', 'Sponsorship agreements, contracts, and partnerships', '#EC4899'),
        ('Marketing', 'Marketing materials, campaigns, and promotional content', '#8B5CF6')
      ON CONFLICT (name) DO NOTHING
    `;
    
    console.log('✅ Updated categories with better structure');
    console.log('✅ Advanced metadata migration completed successfully');
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await sql.end();
  }
}

addAdvancedMetadata();
