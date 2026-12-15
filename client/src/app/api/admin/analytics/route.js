import { NextResponse } from 'next/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

// Admin analytics: resolution speed, category performance, the
// 14-day intake trend, the oldest pending reports, top reporters.
export async function GET(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }
    if (user.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const [summary, byCategory, reportEvents, oldestPending, topReporters, severity] =
      await Promise.all([
        query(
          `SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved,
             COUNT(*) FILTER (WHERE status <> 'resolved')::int AS pending,
             COALESCE(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at)) / 3600)
               FILTER (WHERE resolved_at IS NOT NULL), 0)::float AS avg_resolution_hours,
             COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS last_7_days,
             COUNT(*) FILTER (WHERE resolved_at >= NOW() - INTERVAL '7 days')::int AS resolved_7_days
           FROM reports`
        ),
        query(
          `SELECT c.id, c.name,
                  COUNT(r.id)::int AS total,
                  COUNT(r.id) FILTER (WHERE r.status = 'resolved')::int AS resolved
           FROM categories c
           LEFT JOIN reports r ON r.category_id = c.id
           GROUP BY c.id, c.name
           ORDER BY total DESC`
        ),
        query(
          `SELECT r.id, r.title, r.description, r.address, r.status,
                  r.created_at, r.resolved_at,
                  c.name AS category_name, u.name AS reporter_name,
                  (SELECT ri.url FROM report_images ri
                   WHERE ri.report_id = r.id ORDER BY ri.id LIMIT 1) AS image_url
           FROM reports r
           JOIN categories c ON c.id = r.category_id
           JOIN users u ON u.id = r.user_id
           WHERE r.created_at >= NOW() - INTERVAL '14 days'
              OR r.resolved_at >= NOW() - INTERVAL '14 days'
           ORDER BY r.created_at DESC`
        ),
        query(
          `SELECT r.id, r.title, r.status, r.severity, r.created_at,
                  c.name AS category_name,
                  (SELECT COUNT(*)::int FROM supports s WHERE s.report_id = r.id) AS support_count
           FROM reports r
           JOIN categories c ON c.id = r.category_id
           WHERE r.status <> 'resolved'
           ORDER BY r.created_at ASC
           LIMIT 5`
        ),
        query(
          `SELECT u.name, COUNT(r.id)::int AS reports
           FROM users u
           JOIN reports r ON r.user_id = u.id
           GROUP BY u.id, u.name
           ORDER BY reports DESC
           LIMIT 5`
        ),
        query(
          `SELECT severity, COUNT(*)::int AS count
           FROM reports
           GROUP BY severity
           ORDER BY severity`
        ),
      ]);

    const s = summary.rows[0];
    const trend = [];
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setUTCDate(d.getUTCDate() - i);
      const day = d.toISOString().slice(0, 10);
      const createdReports = reportEvents.rows.filter(
        (r) => new Date(r.created_at).toISOString().slice(0, 10) === day
      );
      const resolvedReports = reportEvents.rows.filter(
        (r) => r.resolved_at && new Date(r.resolved_at).toISOString().slice(0, 10) === day
      );
      trend.push({
        day,
        created: createdReports.length,
        resolved: resolvedReports.length,
        created_reports: createdReports,
        resolved_reports: resolvedReports,
      });
    }

    return NextResponse.json({
      summary: {
        total: s.total,
        resolved: s.resolved,
        pending: s.pending,
        resolution_rate: s.total === 0 ? 0 : Number(((s.resolved / s.total) * 100).toFixed(1)),
        avg_resolution_hours: Number(s.avg_resolution_hours.toFixed(1)),
        last_7_days: s.last_7_days,
        resolved_7_days: s.resolved_7_days,
      },
      by_category: byCategory.rows,
      trend_14_days: trend,
      oldest_pending: oldestPending.rows,
      top_reporters: topReporters.rows,
      by_severity: severity.rows,
    });
  } catch (err) {
    logDbError('getAnalytics', err);
    return NextResponse.json({ error: 'Failed to fetch analytics' }, { status: 500 });
  }
}
