-- FixMyArea migration 2026-12-04 — comments + notifications.
-- Run once on the live database (Supabase SQL editor). Safe to re-run.
-- Also converges a notifications table created in the earlier
-- message-based shape: adds the actor/payload columns, relaxes the
-- message column, and widens the type check to include new_report.

-- COMMENTS (citizens discuss a report; admins can moderate)
CREATE TABLE IF NOT EXISTS comments (
  id         SERIAL PRIMARY KEY,
  report_id  INT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_report ON comments (report_id, created_at);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments (user_id);

-- NOTIFICATIONS (in-app bell: status changes, comments, supports,
-- new reports for admins)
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

-- Converge an older message-shaped notifications table, if present.
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS actor_id INT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '{}'::jsonb;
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
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('status_changed', 'comment', 'support', 'new_report', 'status_reported', 'status_under_review', 'status_in_progress', 'status_resolved'));

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC);
