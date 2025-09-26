CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT,
  source TEXT,
  path TEXT,
  bytes INT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  uploaded_by TEXT,
  category TEXT,
  tags TEXT[],
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  author TEXT,
  expiry_date DATE,
  version TEXT,
  access_level TEXT DEFAULT 'staff' CHECK (access_level IN ('staff', 'public')),
  file_hash TEXT
);

CREATE TABLE IF NOT EXISTS doc_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  chunk_index INT,
  content TEXT,
  embedding vector(1536)
);

CREATE INDEX IF NOT EXISTS idx_doc_chunks_embedding
ON doc_chunks USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT,
  user_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT CHECK (role IN ('user','assistant','tool')),
  content TEXT,
  tool_name TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
  tag TEXT CHECK (tag IN ('Needs Fix','Missed Intent','Perfect','Inaccurate','Helpful','Unhelpful','Off-topic','Technical Issue')),
  note TEXT,
  staff_reviewer TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Add conversation metadata for better tracking
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS user_type TEXT DEFAULT 'guest';
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS session_id TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS is_reviewed BOOLEAN DEFAULT FALSE;

-- Update user_type to support new roles
ALTER TABLE conversations DROP CONSTRAINT IF EXISTS conversations_user_type_check;
ALTER TABLE conversations ADD CONSTRAINT conversations_user_type_check 
  CHECK (user_type IN ('guest', 'trainer', 'admin'));

-- Add message metadata for review
ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_flagged BOOLEAN DEFAULT FALSE;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS review_status TEXT DEFAULT 'pending' CHECK (review_status IN ('pending','reviewed','approved','needs_attention'));

-- Document categories table
CREATE TABLE IF NOT EXISTS document_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  description TEXT,
  color TEXT DEFAULT '#3B82F6',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- User roles and permissions table (for future database-based auth)
CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'trainer', 'guest')),
  name TEXT,
  email TEXT,
  password_hash TEXT, -- For future implementation
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Insert default admin user (password: cooper2024)
INSERT INTO user_roles (username, role, name, password_hash) VALUES 
  ('admin', 'admin', 'Admin User', 'cooper2024') -- In production, use proper password hashing
ON CONFLICT (username) DO NOTHING;

-- Insert default trainer user (password: trainer2024)
INSERT INTO user_roles (username, role, name, password_hash) VALUES 
  ('trainer', 'trainer', 'Trainer User', 'trainer2024') -- In production, use proper password hashing
ON CONFLICT (username) DO NOTHING;

-- Insert default categories
INSERT INTO document_categories (name, description, color) VALUES 
  ('Product Specs', 'Cricket bat specifications, models, and technical details', '#10B981'),
  ('Repairs', 'Repair guides, procedures, and maintenance instructions', '#F59E0B'),
  ('Policies', 'Company policies, procedures, and guidelines', '#8B5CF6'),
  ('Training Manuals', 'Staff training materials and procedures', '#3B82F6'),
  ('Sponsorships', 'Sponsorship agreements, contracts, and partnerships', '#EC4899'),
  ('Shopify FAQs', 'E-commerce, shop-related questions, and customer service', '#EF4444'),
  ('Marketing', 'Marketing materials, campaigns, and promotional content', '#8B5CF6'),
  ('General', 'General documents and miscellaneous information', '#6B7280')
ON CONFLICT (name) DO NOTHING;
