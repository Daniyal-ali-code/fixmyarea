-- Central audit trail for sensitive administrator actions.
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
ALTER TABLE admin_activity_logs ENABLE ROW LEVEL SECURITY;
