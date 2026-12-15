import { NextResponse } from 'next/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

export async function GET(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    if (user.role !== 'admin') return NextResponse.json({ error: 'Admin access required' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = 30;
    const offset = (page - 1) * limit;
    const [items, count] = await Promise.all([
      query(
        `SELECT l.id, l.action, l.entity_type, l.entity_id, l.entity_label,
                l.details, l.created_at, u.name AS actor_name, u.email AS actor_email
         FROM admin_activity_logs l
         LEFT JOIN users u ON u.id = l.actor_id
         ORDER BY l.created_at DESC, l.id DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
      query('SELECT COUNT(*)::int AS total FROM admin_activity_logs')
    ]);
    return NextResponse.json({ activities: items.rows, total: count.rows[0].total, page, pageSize: limit });
  } catch (err) {
    logDbError('admin.listActivity', err);
    return NextResponse.json({ error: 'Failed to load admin activity. Ensure the activity-log migration has been applied.' }, { status: 500 });
  }
}
