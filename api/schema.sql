-- CAMPUS CLOUD Online — Supabase PostgreSQL Schema
-- Optional: api/db.py also runs these CREATE TABLE IF NOT EXISTS statements automatically
-- when DATABASE_URL is configured on Vercel.

CREATE TABLE IF NOT EXISTS cc_projects (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  name TEXT NOT NULL,
  framework TEXT NOT NULL DEFAULT 'static',
  repo_full_name TEXT,
  branch TEXT DEFAULT 'main',
  production_url TEXT,
  preview_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cc_projects_owner ON cc_projects (owner_email);

CREATE TABLE IF NOT EXISTS cc_files (
  project_id TEXT NOT NULL REFERENCES cc_projects(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  content TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, path)
);

CREATE TABLE IF NOT EXISTS cc_integrations (
  owner_email TEXT NOT NULL,
  provider TEXT NOT NULL,
  account_label TEXT,
  token_enc TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (owner_email, provider)
);

CREATE TABLE IF NOT EXISTS cc_env_vars (
  project_id TEXT NOT NULL REFERENCES cc_projects(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value_enc TEXT NOT NULL,
  is_secret BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (project_id, key)
);

CREATE TABLE IF NOT EXISTS cc_deployments (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES cc_projects(id) ON DELETE CASCADE,
  owner_email TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'vercel',
  status TEXT NOT NULL,
  url TEXT,
  target TEXT NOT NULL DEFAULT 'production',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cc_deployments_owner ON cc_deployments (owner_email);

CREATE TABLE IF NOT EXISTS cc_db_links (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  owner_email TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'postgres',
  label TEXT NOT NULL,
  connection_string_enc TEXT NOT NULL,
  host_preview TEXT,
  db_name TEXT,
  status TEXT NOT NULL DEFAULT 'linked',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cc_db_links_owner ON cc_db_links (owner_email, project_id);

CREATE TABLE IF NOT EXISTS cc_users (
  email TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  auth_provider TEXT NOT NULL DEFAULT 'otp',
  login_count INTEGER NOT NULL DEFAULT 1,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cc_users_last_seen ON cc_users (last_seen_at DESC);

CREATE TABLE IF NOT EXISTS cc_project_members (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  project_name TEXT NOT NULL,
  owner_email TEXT NOT NULL,
  owner_name TEXT,
  member_email TEXT NOT NULL,
  member_name TEXT,
  role TEXT NOT NULL DEFAULT 'member',
  status TEXT NOT NULL DEFAULT 'pending',
  invite_token TEXT UNIQUE,
  color TEXT NOT NULL DEFAULT '#80DDB7',
  invited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  UNIQUE (project_id, member_email)
);

CREATE TABLE IF NOT EXISTS cc_collab_presence (
  project_id TEXT NOT NULL,
  user_email TEXT NOT NULL,
  user_name TEXT NOT NULL,
  active_file TEXT,
  cursor_line INTEGER DEFAULT 1,
  cursor_col INTEGER DEFAULT 1,
  color TEXT NOT NULL DEFAULT '#80DDB7',
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, user_email)
);

CREATE TABLE IF NOT EXISTS cc_collab_files (
  project_id TEXT NOT NULL,
  path TEXT NOT NULL,
  content TEXT NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, path)
);

CREATE TABLE IF NOT EXISTS cc_activity_log (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cc_activity_project ON cc_activity_log (project_id, created_at DESC);

