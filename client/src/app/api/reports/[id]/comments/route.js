import { NextResponse } from 'next/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { parseIdParam, parseJsonBody } from '@/lib/http';
import { checkRateLimit } from '@/lib/rate-limit';
import { notify } from '@/lib/notify';

const COMMENT_SELECT = `
  SELECT c.id, c.report_id, c.body, c.created_at,
         c.user_id, u.name AS author_name, u.role AS author_role
  FROM comments c
  JOIN users u ON u.id = c.user_id
`;

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const reportId = parseIdParam(id);
    if (reportId === null) {
      return NextResponse.json({ error: 'Invalid report id' }, { status: 400 });
    }

    const exists = await query('SELECT 1 FROM reports WHERE id = $1', [reportId]);
    if (exists.rows.length === 0) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    const { rows } = await query(
      `${COMMENT_SELECT} WHERE c.report_id = $1 ORDER BY c.created_at ASC, c.id ASC`,
      [reportId]
    );
    return NextResponse.json({ comments: rows });
  } catch (err) {
    logDbError('listComments', err);
    return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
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

    const limited = checkRateLimit(`comment:${user.id}`, {
      limit: 20,
      windowMs: 60_000,
    });
    if (limited) {
      return NextResponse.json(
        { error: 'Too many comments, please try again later' },
        { status: 429, headers: { 'Retry-After': String(limited.retryAfterSeconds) } }
      );
    }

    const { body, error } = await parseJsonBody(request);
    if (error) {
      return NextResponse.json({ error }, { status: 400 });
    }
    const text = typeof body.body === 'string' ? body.body.trim() : '';
    if (!text || text.length > 1000) {
      return NextResponse.json(
        { error: 'Comment must be between 1 and 1000 characters' },
        { status: 400 }
      );
    }

    const report = await query('SELECT user_id FROM reports WHERE id = $1', [reportId]);
    if (report.rows.length === 0) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    const { rows } = await query(
      `INSERT INTO comments (report_id, user_id, body) VALUES ($1, $2, $3) RETURNING id`,
      [reportId, user.id, text]
    );

    await notify(null, {
      userId: report.rows[0].user_id,
      type: 'comment',
      reportId,
      actorId: user.id,
    });

    const created = await query(`${COMMENT_SELECT} WHERE c.id = $1`, [rows[0].id]);
    return NextResponse.json({ comment: created.rows[0] }, { status: 201 });
  } catch (err) {
    logDbError('createComment', err);
    return NextResponse.json({ error: 'Failed to post comment' }, { status: 500 });
  }
}
