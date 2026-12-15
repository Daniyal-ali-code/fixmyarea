-- FixMyArea account controls migration — 2026-12-15
-- Adds a persistent account state for administrator deactivation.
-- Safe to run more than once. Existing accounts remain active.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_users_active_role
  ON users (is_active, role);
