import { NextResponse } from 'next/server';
import { query, withTransaction, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { parseIdParam, parseJsonBody } from '@/lib/http';
import { deleteByUrl } from '@/lib/storage';
import { computePriority } from '@/lib/priority.service';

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
      logDbError('status_history lookup failed', historyErr);
    }

    return NextResponse.json({
      report: rows[0],
      images: images.rows,
      status_history: statusHistory,
    });
  } catch (err) {
    logDbError('getReport', err);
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

    const { rows } = await query('SELECT user_id, title FROM reports WHERE id = $1', [reportId]);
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
    if (user.role === 'admin') {
      // Admin deletions through this shared endpoint must be audited too;
      // the dedicated admin route is not the only reachable API path.
      await withTransaction(async (client) => {
        const deleted = await client.query(
          'DELETE FROM reports WHERE id = $1 RETURNING id',
          [reportId]
        );
        if (deleted.rows.length === 0) throw new Error('REPORT_NOT_FOUND');
        await client.query(
          `INSERT INTO admin_activity_logs
             (actor_id, action, entity_type, entity_id, entity_label, details)
           VALUES ($1, 'report_deleted', 'report', $2, $3, $4::jsonb)`,
          [user.id, reportId, rows[0].title, JSON.stringify({ title: rows[0].title })]
        );
      });
    } else {
      await query('DELETE FROM reports WHERE id = $1', [reportId]);
    }
    for (const f of files.rows) {
      if (f.url) await deleteByUrl(f.url).catch(() => {});
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    logDbError('deleteReport', err);
    return NextResponse.json({ error: 'Failed to delete report' }, { status: 500 });
  }
}


// Owner (or admin) can correct report details. Status and resolution data
// remain controlled by the moderation workflow.
export async function PATCH(request, { params }) {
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

    const { body, error } = await parseJsonBody(request);
    if (error) {
      return NextResponse.json({ error }, { status: 400 });
    }

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const address = body.address == null ? null : String(body.address).trim();
    const categoryId = Number(body.category_id);
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const severity = Number(body.severity);

    if (!title || title.length > 150) {
      return NextResponse.json({ error: 'Title is required and must be 150 characters or fewer' }, { status: 400 });
    }
    if (!description || description.length > 2000) {
      return NextResponse.json({ error: 'Description is required and must be 2000 characters or fewer' }, { status: 400 });
    }
    if (address && address.length > 300) {
      return NextResponse.json({ error: 'Address must be 300 characters or fewer' }, { status: 400 });
    }
    if (!Number.isInteger(categoryId)) {
      return NextResponse.json({ error: 'Select a valid category' }, { status: 400 });
    }
    if (body.latitude == null || !Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      return NextResponse.json({ error: 'Latitude must be between -90 and 90' }, { status: 400 });
    }
    if (body.longitude == null || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return NextResponse.json({ error: 'Longitude must be between -180 and 180' }, { status: 400 });
    }
    if (!Number.isInteger(severity) || severity < 1 || severity > 5) {
      return NextResponse.json({ error: 'Severity must be between 1 and 5' }, { status: 400 });
    }

    const existing = await query(
      'SELECT user_id, status FROM reports WHERE id = $1',
      [reportId]
    );
    if (existing.rows.length === 0) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }
    if (user.role !== 'admin' && existing.rows[0].user_id !== user.id) {
      return NextResponse.json({ error: 'You can only edit your own reports' }, { status: 403 });
    }
    if (existing.rows[0].status === 'resolved') {
      return NextResponse.json({ error: 'Resolved reports can no longer be edited' }, { status: 409 });
    }

    const category = await query('SELECT id FROM categories WHERE id = $1', [categoryId]);
    if (category.rows.length === 0) {
      return NextResponse.json({ error: 'Select a valid category' }, { status: 400 });
    }

    const { rows } = await query(
      `UPDATE reports
       SET title = $1,
           description = $2,
           category_id = $3,
           latitude = $4,
           longitude = $5,
           address = $6,
           severity = $7,
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
      [title, description, categoryId, latitude, longitude, address || null, severity, reportId]
    );

    try {
      const score = await computePriority(reportId);
      if (score !== null) rows[0].priority_score = score;
    } catch (priorityErr) {
      logDbError('computePriority after report edit failed', priorityErr);
    }

    return NextResponse.json({ report: rows[0] });
  } catch (err) {
    logDbError('updateReport', err);
    return NextResponse.json({ error: 'Failed to update report' }, { status: 500 });
  }
}
