import { NextResponse } from 'next/server';
import { query, logDbError } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

export async function GET(request) {
  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'No token provided' }, { status: 401 });
    }
    if (user.role !== 'admin') {
      return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
    }

    const result = await query(
      `SELECT
         r.id, r.title, r.description, r.address, r.latitude, r.longitude,
         r.status, r.created_at, c.name AS category_name,
         u.name AS reporter_name,
         (SELECT ri.url FROM report_images ri
          WHERE ri.report_id = r.id ORDER BY ri.id LIMIT 1) AS image_url
       FROM reports r
       JOIN categories c ON c.id = r.category_id
       JOIN users u ON u.id = r.user_id
       WHERE r.latitude IS NOT NULL AND r.longitude IS NOT NULL
       ORDER BY r.created_at DESC
       LIMIT 500`
    );

    return NextResponse.json({ reports: result.rows });
  } catch (err) {
    logDbError('admin.mapReports', err);
    return NextResponse.json({ error: 'Failed to load report locations' }, { status: 500 });
  }
}
