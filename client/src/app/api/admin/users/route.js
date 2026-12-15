import { NextResponse } from 'next/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

export async function GET(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    if (user.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim().slice(0, 100);
    const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = 25;
    const offset = (page - 1) * limit;
    const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;

    const [usersResult, countResult] = await Promise.all([
      query(
        `SELECT
           u.id, u.name, u.email, u.role, u.is_active, u.created_at,
           COUNT(r.id)::int AS report_count
         FROM users u
         LEFT JOIN reports r ON r.user_id = u.id
         WHERE ($1 = '' OR u.name ILIKE $2 OR u.email ILIKE $2)
         GROUP BY u.id
         ORDER BY u.created_at DESC, u.id DESC
         LIMIT $3 OFFSET $4`,
        [search, pattern, limit, offset]
      ),
      query(
        `SELECT COUNT(*)::int AS total
         FROM users u
         WHERE ($1 = '' OR u.name ILIKE $2 OR u.email ILIKE $2)`,
        [search, pattern]
      ),
    ]);

    return NextResponse.json({
      users: usersResult.rows,
      total: countResult.rows[0].total,
      page,
      pageSize: limit,
    });
  } catch (err) {
    logDbError('admin.listUsers', err);
    return NextResponse.json({ error: 'Failed to load users' }, { status: 500 });
  }
}
