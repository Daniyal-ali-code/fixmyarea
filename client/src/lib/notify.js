import 'server-only';
import { query } from './db';

// Insert one in-app notification. Runs on the caller's transaction
// client when given, so a status change and its notification commit
// together. Never notifies a user about their own action.
export async function notify(client, { userId, type, reportId = null, actorId = null, payload = {} }) {
  if (!userId || (actorId && Number(actorId) === Number(userId))) return;
  const run = client ? client.query.bind(client) : query;
  await run(
    `INSERT INTO notifications (user_id, type, report_id, actor_id, payload)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [userId, type, reportId, actorId, JSON.stringify(payload)]
  );
}

// Pool-based convenience wrapper for best-effort post-commit triggers.
export async function notifyUser({ userId, type, reportId = null, actorId = null, payload = {} }) {
  return notify(null, { userId, type, reportId, actorId, payload });
}
