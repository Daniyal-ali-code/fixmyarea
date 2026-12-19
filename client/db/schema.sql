-- FixMyArea FULL database setup — 2026-12-06
-- ============================================================
-- Run this ONCE in the Supabase SQL Editor (or psql) to create or
-- repair the COMPLETE schema the app needs. Safe to re-run any
-- number of times: every statement is idempotent, existing data
-- is never dropped or changed (only missing tables/columns/
-- constraints/indexes are added, and the 5 seed categories are
-- inserted if absent).
--
-- This file SUPERSEDES fixmyarea-migration-2026-12-04.sql — that
-- file only added comments + notifications; this one covers the
-- whole schema, including the 2026-12-04 convergence logic.
--
-- The app connects directly with DATABASE_URL (Postgres pooler),
-- never through PostgREST. Row Level Security is enabled with no
-- policies at the end so the public anon key cannot read or write
-- these tables through the Supabase REST API; the app's direct
-- connection (table owner) is unaffected.

-- The Supabase SQL Editor can run as a restricted role; reset to
-- the session's real role so DDL is allowed.
reset role;

-- ------------------------------------------------------------
-- USERS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role          VARCHAR(10) DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(10) DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

-- Email must be unique (registration relies on it). Added only if
-- no unique constraint on email exists yet; if legacy duplicate
-- emails exist this raises a NOTICE instead of failing the file.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'users'::regclass AND contype = 'u'
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute
                          WHERE attrelid = 'users'::regclass AND attname = 'email')]
  ) THEN
    BEGIN
      ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email);
    EXCEPTION WHEN others THEN
      RAISE NOTICE 'users.email unique constraint not added (%). Resolve duplicate emails, then re-run.', SQLERRM;
    END;
  END IF;
END $$;

DO $$
BEGIN
  ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
  BEGIN
    ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('user', 'admin'));
  EXCEPTION WHEN others THEN
    RAISE NOTICE 'users role check not added (%).', SQLERRM;
  END;
END $$;

-- ------------------------------------------------------------
-- CATEGORIES (+ the 5 seed categories the app expects)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id    SERIAL PRIMARY KEY,
  name  VARCHAR(50) UNIQUE NOT NULL,
  icon  VARCHAR(50)
);

ALTER TABLE categories ADD COLUMN IF NOT EXISTS icon VARCHAR(50);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'categories'::regclass AND contype = 'u'
      AND conkey = ARRAY[(SELECT attnum FROM pg_attribute
                          WHERE attrelid = 'categories'::regclass AND attname = 'name')]
  ) THEN
    BEGIN
      ALTER TABLE categories ADD CONSTRAINT categories_name_key UNIQUE (name);
    EXCEPTION WHEN others THEN
      RAISE NOTICE 'categories.name unique constraint not added (%).', SQLERRM;
    END;
  END IF;
END $$;

INSERT INTO categories (name, icon) VALUES
  ('Road',        'road'),
  ('Garbage',     'trash'),
  ('Water',       'droplet'),
  ('Streetlight', 'lightbulb'),
  ('Other',       'alert-circle')
ON CONFLICT (name) DO NOTHING;

-- ------------------------------------------------------------
-- REPORTS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
  id             SERIAL PRIMARY KEY,
  user_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id    INT NOT NULL REFERENCES categories(id),
  title          VARCHAR(150) NOT NULL,
  description    TEXT NOT NULL,
  latitude       DOUBLE PRECISION NOT NULL,
  longitude      DOUBLE PRECISION NOT NULL,
  address        TEXT,
  severity       SMALLINT NOT NULL DEFAULT 2 CHECK (severity BETWEEN 1 AND 5),
  status         VARCHAR(20) NOT NULL DEFAULT 'reported'
                 CHECK (status IN ('reported', 'under_review', 'in_progress', 'resolved')),
  priority_score DOUBLE PRECISION NOT NULL DEFAULT 0,
  duplicate_of   INT REFERENCES reports(id) ON DELETE SET NULL,
  resolution_image_url TEXT,
  resolution_note      TEXT,
  resolved_by          INT REFERENCES users(id),
  resolved_at          TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Convergence for older reports tables missing later columns.
ALTER TABLE reports ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS severity SMALLINT NOT NULL DEFAULT 2;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS priority_score DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS duplicate_of INT REFERENCES reports(id) ON DELETE SET NULL;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS resolution_image_url TEXT;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS resolution_note TEXT;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS resolved_by INT REFERENCES users(id);
ALTER TABLE reports ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_status_check;
  BEGIN
    ALTER TABLE reports ADD CONSTRAINT reports_status_check
      CHECK (status IN ('reported', 'under_review', 'in_progress', 'resolved'));
  EXCEPTION WHEN others THEN
    RAISE NOTICE 'reports status check not added (%).', SQLERRM;
  END;
  ALTER TABLE reports DROP CONSTRAINT IF EXISTS reports_severity_check;
  BEGIN
    ALTER TABLE reports ADD CONSTRAINT reports_severity_check
      CHECK (severity BETWEEN 1 AND 5);
  EXCEPTION WHEN others THEN
    RAISE NOTICE 'reports severity check not added (%).', SQLERRM;
  END;
END $$;

CREATE INDEX IF NOT EXISTS idx_reports_location ON reports (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_reports_category_location ON reports (category_id, latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_reports_status   ON reports (status);
CREATE INDEX IF NOT EXISTS idx_reports_user     ON reports (user_id);
CREATE INDEX IF NOT EXISTS idx_reports_category ON reports (category_id);

-- ------------------------------------------------------------
-- REPORT IMAGES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS report_images (
  id         SERIAL PRIMARY KEY,
  report_id  INT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- SUPPORTS ("me too" upvotes)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS supports (
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_id  INT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, report_id)
);

-- ------------------------------------------------------------
-- STATUS HISTORY (audit trail for status changes)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS status_history (
  id         SERIAL PRIMARY KEY,
  report_id  INT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  old_status VARCHAR(20),
  new_status VARCHAR(20) NOT NULL,
  changed_by INT REFERENCES users(id),
  note       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------
-- ADMIN ACTIVITY LOG (sensitive administrative actions)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id INT REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(30) NOT NULL,
  entity_id INT,
  entity_label TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created
  ON admin_activity_logs (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_actor
  ON admin_activity_logs (actor_id, created_at DESC);

-- ------------------------------------------------------------
-- PASSWORD RESET OTPS (only the SHA-256 hash of the code is
-- stored, never the code itself)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS password_reset_otps (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  otp_hash   TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  attempts   INT NOT NULL DEFAULT 0,
  used_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_otps_user ON password_reset_otps (user_id);

-- ------------------------------------------------------------
-- COMMENTS (citizens discuss a report; admins can moderate)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS comments (
  id         SERIAL PRIMARY KEY,
  report_id  INT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_report ON comments (report_id, created_at);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments (user_id);

-- ------------------------------------------------------------
-- NOTIFICATIONS (in-app bell: status changes, comments,
-- supports, new reports for admins)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(30) NOT NULL CHECK (type IN ('status_changed', 'comment', 'support', 'new_report')),
  report_id  INT REFERENCES reports(id) ON DELETE CASCADE,
  actor_id   INT REFERENCES users(id) ON DELETE SET NULL,
  payload    JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Converge an older message-shaped notifications table, if present
-- (carried over from the 2026-12-04 migration).
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS actor_id INT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'notifications' AND column_name = 'message'
  ) THEN
    ALTER TABLE notifications ALTER COLUMN message DROP NOT NULL;
  END IF;
END $$;

-- Widen the type check (older tables only allowed three types).
DO $$
BEGIN
  ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
  BEGIN
    ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
      CHECK (type IN ('status_changed', 'comment', 'support', 'new_report', 'status_reported', 'status_under_review', 'status_in_progress', 'status_resolved'));
  EXCEPTION WHEN others THEN
    RAISE NOTICE 'notifications type check not added (%).', SQLERRM;
  END;
END $$;

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC);

-- ------------------------------------------------------------
-- OPTIONAL PASSKEY AUTHENTICATION
-- Public keys only; biometric templates remain on the user's device.
-- Also available as the standalone 2026-12-19 migration.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS passkey_credentials (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  counter BIGINT NOT NULL DEFAULT 0,
  transports TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  device_type VARCHAR(30),
  backed_up BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_passkey_credentials_user
  ON passkey_credentials (user_id, created_at DESC);

-- ------------------------------------------------------------
-- ROW LEVEL SECURITY: lock the PostgREST/anon surface.
-- The app connects directly as the table owner via DATABASE_URL,
-- which bypasses RLS, so no policies are needed for the app.
-- With RLS enabled and no policies, the public anon key gets
-- nothing through the REST API.
-- ------------------------------------------------------------
ALTER TABLE users               ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories          ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports             ENABLE ROW LEVEL SECURITY;
ALTER TABLE report_images       ENABLE ROW LEVEL SECURITY;
ALTER TABLE supports            ENABLE ROW LEVEL SECURITY;
ALTER TABLE status_history      ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments            ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications       ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE passkey_credentials  ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------
-- VERIFICATION (prints what exists after the run)
-- ------------------------------------------------------------
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('users', 'categories', 'reports', 'report_images',
                     'supports', 'status_history', 'password_reset_otps',
                     'comments', 'notifications', 'admin_activity_logs', 'passkey_credentials')
ORDER BY table_name;

SELECT COUNT(*) AS category_count FROM categories;
