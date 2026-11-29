CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student',
  student_roll_number TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS students (
  roll_number TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  program TEXT,
  branch TEXT,
  semester INTEGER,
  section TEXT,
  phone TEXT DEFAULT '',
  bio TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  roll_number TEXT NOT NULL,
  type TEXT NOT NULL,
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Submitted',
  remarks TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS s6_attendance_entries (
 roll_number TEXT NOT NULL,
 date TEXT NOT NULL,
 slot_id TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('present','absent','duty','cancelled')),
 actual_subject TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY(roll_number,date,slot_id)
);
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
