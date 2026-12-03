import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { parseIdParam } from '@/lib/http';
import { deleteByUrl } from '@/lib/storage';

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

// Owner (or admin) delete. The report form uses this to roll back a
// just-created report when its photo upload fails, so a failed
// submit never leaves a photo-less orphan behind.
export async function DELETE(request, { params }) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }

    const { id } = await params;
    const reportId = parseIdParam(id);
    if (reportId === null) {
      return NextResponse.json({ error: 'Invalid report id' }, { status: 400 });
    }

    const { rows } = await query('SELECT user_id FROM reports WHERE id = $1', [reportId]);
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }
    if (user.role !== 'admin' && rows[0].user_id !== user.id) {
      return NextResponse.json({ error: 'You can only delete your own reports' }, { status: 403 });
    }

    const files = await query(
      `SELECT resolution_image_url AS url FROM reports WHERE id = $1
       UNION ALL
       SELECT url FROM report_images WHERE report_id = $1`,
      [reportId]
    );
    await query('DELETE FROM reports WHERE id = $1', [reportId]);
    for (const f of files.rows) {
      if (f.url) await deleteByUrl(f.url).catch(() => {});
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('deleteReport error:', err);
    return NextResponse.json({ error: 'Failed to delete report' }, { status: 500 });
  }
}
