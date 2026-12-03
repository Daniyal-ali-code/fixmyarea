import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { parseIdParam } from '@/lib/http';

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const reportId = parseIdParam(id);
    if (reportId === null) {
      return NextResponse.json({ error: 'Invalid report id' }, { status: 400 });
    }

    const { rows } = await query(
      `SELECT
         r.*,
         c.name AS category_name, c.icon AS category_icon,
         u.name AS reporter_name,
         resolver.name AS resolver_name,
         (SELECT COUNT(*)::int FROM supports s WHERE s.report_id = r.id) AS support_count
       FROM reports r
       JOIN categories c ON c.id = r.category_id
       JOIN users u      ON u.id = r.user_id
       LEFT JOIN users resolver ON resolver.id = r.resolved_by
       WHERE r.id = $1`,
      [reportId]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    const images = await query(
      'SELECT id, url FROM report_images WHERE report_id = $1 ORDER BY id',
      [reportId]
    );

    // Status journey for the timeline (oldest first). The initial
    // "reported" step is the report's created_at, so it is not
    // duplicated here.
    let statusHistory = [];
    try {
      const history = await query(
        `SELECT old_status, new_status, created_at
         FROM status_history
         WHERE report_id = $1
         ORDER BY created_at ASC`,
        [reportId]
      );
      statusHistory = history.rows;
    } catch (historyErr) {
      console.error('status_history lookup failed:', historyErr);
    }

    return NextResponse.json({
      report: rows[0],
      images: images.rows,
      status_history: statusHistory,
    });
  } catch (err) {
    console.error('getReport error:', err);
    return NextResponse.json({ error: 'Failed to fetch report' }, { status: 500 });
  }
}
