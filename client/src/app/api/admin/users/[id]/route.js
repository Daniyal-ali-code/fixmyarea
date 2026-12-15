import { NextResponse } from 'next/server';
import { query, withTransaction, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { parseJsonBody } from '@/lib/http';

function parseUserId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

async function requireAdmin(request) {
  const admin = await getUserFromRequest(request);
  if (!admin) {
    return { error: NextResponse.json({ error: 'Authentication required' }, { status: 401 }) };
  }
  if (admin.role !== 'admin') {
    return { error: NextResponse.json({ error: 'Admin access required' }, { status: 403 }) };
  }
  return { admin };
}

export async function GET(request, { params }) {
  try {
    const access = await requireAdmin(request);
    if (access.error) return access.error;

    const { id: rawId } = await params;
    const id = parseUserId(rawId);
    if (!id) return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });

    const userResult = await query(
      `SELECT id, name, email, role, is_active, created_at
       FROM users WHERE id = $1`,
      [id]
    );
    if (userResult.rows.length === 0) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const reportsResult = await query(
      `SELECT r.id, r.title, r.description, r.address, r.status, r.severity,
              r.created_at, c.name AS category_name,
              COALESCE(s.support_count, 0) AS support_count
       FROM reports r
       JOIN categories c ON c.id = r.category_id
       LEFT JOIN (
         SELECT report_id, COUNT(*)::int AS support_count
         FROM supports GROUP BY report_id
       ) s ON s.report_id = r.id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC
       LIMIT 100`,
      [id]
    );

    return NextResponse.json({
      user: userResult.rows[0],
      reports: reportsResult.rows,
    });
  } catch (err) {
    logDbError('admin.getUser', err);
    return NextResponse.json({ error: 'Failed to load user details' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const access = await requireAdmin(request);
    if (access.error) return access.error;

    const { id: rawId } = await params;
    const id = parseUserId(rawId);
    if (!id) return NextResponse.json({ error: 'Invalid user ID' }, { status: 400 });

    const { body, error } = await parseJsonBody(request);
    if (error) return NextResponse.json({ error }, { status: 400 });
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'A JSON object is required' }, { status: 400 });
    }

    const keys = Object.keys(body);
    if (keys.length === 0 || keys.some((key) => !['role', 'is_active'].includes(key))) {
      return NextResponse.json({ error: 'Only role and is_active can be changed' }, { status: 400 });
    }
    if (Object.hasOwn(body, 'role') && !['user', 'admin'].includes(body.role)) {
      return NextResponse.json({ error: 'Role must be user or admin' }, { status: 400 });
    }
    if (Object.hasOwn(body, 'is_active') && typeof body.is_active !== 'boolean') {
      return NextResponse.json({ error: 'is_active must be a boolean' }, { status: 400 });
    }
    if (id === access.admin.id) {
      return NextResponse.json({ error: 'You cannot change your own account controls' }, { status: 400 });
    }

    const updated = await withTransaction(async (client) => {
      // Serialize admin-status changes so two concurrent requests cannot
      // both remove the final active administrator.
      await client.query('SELECT pg_advisory_xact_lock($1)', [4201501]);

      const currentResult = await client.query(
        'SELECT id, name, role, is_active FROM users WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (currentResult.rows.length === 0) {
        return { notFound: true };
      }
      const current = currentResult.rows[0];
      const nextRole = Object.hasOwn(body, 'role') ? body.role : current.role;
      const nextActive = Object.hasOwn(body, 'is_active') ? body.is_active : current.is_active;
      const removesAdmin = current.role === 'admin' && current.is_active === true &&
        !(nextRole === 'admin' && nextActive === true);

      if (removesAdmin) {
        const countResult = await client.query(
          `SELECT COUNT(*)::int AS count
           FROM users
           WHERE role = 'admin' AND is_active = TRUE AND id <> $1`,
          [id]
        );
        if (countResult.rows[0].count < 1) {
          return { lastAdmin: true };
        }
      }

      const result = await client.query(
        `UPDATE users SET role = $1, is_active = $2
         WHERE id = $3
         RETURNING id, name, email, role, is_active, created_at`,
        [nextRole, nextActive, id]
      );

      if (current.role !== nextRole || current.is_active !== nextActive) {
        await client.query(
          `INSERT INTO admin_activity_logs
             (actor_id, action, entity_type, entity_id, entity_label, details)
           VALUES ($1, 'user_updated', 'user', $2, $3, $4::jsonb)`,
          [access.admin.id, id, current.name,
            JSON.stringify({
              old_role: current.role, new_role: nextRole,
              old_is_active: current.is_active, new_is_active: nextActive
            })]
        );
      }
      return { user: result.rows[0] };
    });

    if (updated.notFound) return NextResponse.json({ error: 'User not found' }, { status: 404 });
    if (updated.lastAdmin) {
      return NextResponse.json(
        { error: 'The last active administrator cannot be demoted or deactivated.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ user: updated.user });
  } catch (err) {
    logDbError('admin.updateUser', err);
    return NextResponse.json({ error: 'Failed to update user account' }, { status: 500 });
  }
}
