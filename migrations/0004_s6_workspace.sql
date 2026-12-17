-- Additive, idempotent S6 migration. No legacy academic records are deleted.
CREATE TABLE IF NOT EXISTS s6_workspace (
 roll_number TEXT PRIMARY KEY,
 payload TEXT NOT NULL,
 revision INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_migrations (
 id TEXT PRIMARY KEY,
 applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
UPDATE students SET semester=6 WHERE semester IS NULL OR semester<>6;
INSERT OR IGNORE INTO app_migrations(id) VALUES ('0004_s6_workspace');
