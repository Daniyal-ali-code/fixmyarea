import { NextResponse } from 'next/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

// The signed-in citizen's profile: impact stats, their reports, the
// reports they support, and recent activity on their reports.
export async function GET(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }

    // The JWT payload carries only id + role; the profile hero needs
    // the real name/email, so read them from the users table.
    const { rows: meRows } = await query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [user.id]
    );
    const me = meRows[0] || { id: user.id, role: user.role };

    const [stats, myReports, supported, activity] = await Promise.all([
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM reports WHERE user_id = $1) AS reports_count,
           (SELECT COUNT(*)::int FROM reports WHERE user_id = $1 AND status = 'resolved') AS resolved_count,
           (SELECT COUNT(*)::int FROM supports WHERE user_id = $1) AS supports_given,
           (SELECT COUNT(*)::int FROM supports s JOIN reports r ON r.id = s.report_id WHERE r.user_id = $1) AS supports_received,
           (SELECT COUNT(*)::int FROM comments WHERE user_id = $1) AS comments_count`,
        [user.id]
      ),
      query(
        `SELECT r.id, r.title, r.description, r.address, r.status, r.severity, r.created_at,
                c.name AS category_name,
                (SELECT COUNT(*)::int FROM supports s WHERE s.report_id = r.id) AS support_count,
                (SELECT COUNT(*)::int FROM comments cm WHERE cm.report_id = r.id) AS comment_count,
                (SELECT url FROM report_images i WHERE i.report_id = r.id ORDER BY i.id ASC LIMIT 1) AS image_url
         FROM reports r
         JOIN categories c ON c.id = r.category_id
         WHERE r.user_id = $1
         ORDER BY r.created_at DESC
         LIMIT 12`,
        [user.id]
      ),
      query(
        `SELECT r.id, r.title, r.description, r.address, r.status, r.severity, r.created_at,
                c.name AS category_name,
                u.name AS reporter_name,
                (SELECT COUNT(*)::int FROM supports s WHERE s.report_id = r.id) AS support_count,
                (SELECT COUNT(*)::int FROM comments cm WHERE cm.report_id = r.id) AS comment_count,
                (SELECT url FROM report_images i WHERE i.report_id = r.id ORDER BY i.id ASC LIMIT 1) AS image_url
         FROM supports s
         JOIN reports r ON r.id = s.report_id
         JOIN categories c ON c.id = r.category_id
         JOIN users u ON u.id = r.user_id
         WHERE s.user_id = $1
         ORDER BY s.created_at DESC
         LIMIT 12`,
        [user.id]
      ),
      query(
        `SELECT n.id, n.type, n.report_id, n.payload, n.created_at, r.title AS report_title
         FROM notifications n
         LEFT JOIN reports r ON r.id = n.report_id
         WHERE n.user_id = $1
         ORDER BY n.created_at DESC, n.id DESC
         LIMIT 8`,
        [user.id]
      ),
    ]);

    return NextResponse.json({
      user: { id: me.id, name: me.name, email: me.email, role: me.role, created_at: me.created_at },
      stats: stats.rows[0],
      my_reports: myReports.rows,
      supported_reports: supported.rows,
      activity: activity.rows,
    });
  } catch (err) {
    logDbError('getProfile', err);
    return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 });
  }
}
