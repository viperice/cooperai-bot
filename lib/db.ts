import postgres from 'postgres';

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

export const sql = fromEnv();
