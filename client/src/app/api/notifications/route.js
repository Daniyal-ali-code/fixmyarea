import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { parseJsonBody } from '@/lib/http';

export async function GET(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }

    const [list, unread] = await Promise.all([
      query(
        `SELECT n.id, n.type, n.report_id, n.payload, n.is_read, n.created_at,
                r.title AS report_title
         FROM notifications n
         LEFT JOIN reports r ON r.id = n.report_id
         WHERE n.user_id = $1
         ORDER BY n.created_at DESC, n.id DESC
         LIMIT 30`,
        [user.id]
      ),
      query(
        'SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE',
        [user.id]
      ),
    ]);

    return NextResponse.json({
      notifications: list.rows,
      unread: unread.rows[0].count,
    });
  } catch (err) {
    console.error('listNotifications error:', err);
    return NextResponse.json({ error: 'Failed to fetch notifications' }, { status: 500 });
  }
}

// PATCH { all: true } marks everything read; PATCH { id } marks one.
export async function PATCH(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }

    const { body, error } = await parseJsonBody(request);
    if (error) {
      return NextResponse.json({ error }, { status: 400 });
    }

    if (body.all === true) {
      await query(
        'UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE',
        [user.id]
      );
      return NextResponse.json({ updated: true });
    }

    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Provide { all: true } or a notification id' }, { status: 400 });
    }
    await query(
      'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2',
      [id, user.id]
    );
    return NextResponse.json({ updated: true });
  } catch (err) {
    console.error('markNotificationsRead error:', err);
    return NextResponse.json({ error: 'Failed to update notifications' }, { status: 500 });
  }
}
