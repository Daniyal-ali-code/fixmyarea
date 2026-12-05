import { NextResponse } from 'next/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { parseIdParam } from '@/lib/http';

// Delete a comment: its author, or an admin moderating.
export async function DELETE(request, { params }) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }

    const { id, cid } = await params;
    const reportId = parseIdParam(id);
    const commentId = parseIdParam(cid);
    if (reportId === null || commentId === null) {
      return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    }

    const { rows } = await query(
      'SELECT user_id FROM comments WHERE id = $1 AND report_id = $2',
      [commentId, reportId]
    );
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Comment not found' }, { status: 404 });
    }
    if (rows[0].user_id !== user.id && user.role !== 'admin') {
      return NextResponse.json({ error: 'You can only delete your own comments' }, { status: 403 });
    }

    await query('DELETE FROM comments WHERE id = $1', [commentId]);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    logDbError('deleteComment', err);
    return NextResponse.json({ error: 'Failed to delete comment' }, { status: 500 });
  }
}
