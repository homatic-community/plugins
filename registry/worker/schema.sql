-- D1 `homatic-plugins-stats` (binding DB): prod downloads per plugin. Apply: npx wrangler d1 execute homatic-plugins-stats --remote --file schema.sql
CREATE TABLE IF NOT EXISTS downloads (id TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0);
