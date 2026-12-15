// Local demo seed for FixMyArea testing (NOT for production).
// Run: node db/seed-demo.mjs  (needs DATABASE_URL in env)
import pg from 'pg';
import bcrypt from 'bcrypt';

const { Pool } = pg;
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('DATABASE_URL is required.');
  process.exit(1);
}

let database;
try {
  database = new URL(databaseUrl);
} catch {
  console.error('DATABASE_URL is invalid.');
  process.exit(1);
}

const databaseName = decodeURIComponent(database.pathname.slice(1)).toLowerCase();
const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(database.hostname);
const isDemoDatabase = /demo|test|local/.test(databaseName);

if (process.env.ALLOW_DEMO_SEED !== 'true' || !isLocalHost || !isDemoDatabase) {
  console.error(
    'Refusing to seed: this script deletes all reports and recreates demo data. ' +
    'Use a local database named with demo, test, or local, and set ALLOW_DEMO_SEED=true.'
  );
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl });

async function main() {
  const hash = await bcrypt.hash('demo1234', 10);
  const users = [
    ['Admin Officer', 'admin@demo.local', 'admin'],
    ['Ayesha Khan', 'ayesha@demo.local', 'user'],
    ['Bilal Ahmed', 'bilal@demo.local', 'user'],
    ['Fatima Noor', 'fatima@demo.local', 'user'],
    ['Usman Tariq', 'usman@demo.local', 'user'],
  ];
  const userIds = {};
  for (const [name, email, role] of users) {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4)
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role
       RETURNING id`,
      [name, email, hash, role]
    );
    userIds[email] = rows[0].id;
  }

  const cats = {};
  const { rows: catRows } = await pool.query('SELECT id, name FROM categories');
  for (const c of catRows) cats[c.name] = c.id;

  await pool.query('DELETE FROM reports');

  // Karachi-ish coordinates around Gulshan / Clifton / Nazimabad.
  const reports = [
    ['ayesha@demo.local', 'Road', 'Deep pothole near main chowk', 'A deep pothole has opened in the middle of the road near the main chowk. Bikes are slipping, especially at night.', 24.9205, 67.0912, 'Main Chowk, Gulshan-e-Iqbal', 5, 'in_progress', 2],
    ['bilal@demo.local', 'Garbage', 'Garbage dump overflowing at corner', 'The corner dump has not been cleared for a week. Waste is spilling onto the footpath and smells terrible.', 24.8138, 67.0301, 'Block 5, Clifton', 4, 'reported', 1],
    ['fatima@demo.local', 'Streetlight', 'Three streetlights out on our street', 'Three consecutive streetlights are dead on our street. It is completely dark after 8pm and feels unsafe.', 24.9056, 67.0822, 'Street 12, Gulshan Block 13', 3, 'under_review', 1],
    ['usman@demo.local', 'Water', 'Water pipeline leaking for two days', 'Clean water is gushing from a broken joint near the park gate. The road is flooded every morning.', 24.8735, 67.0647, 'Near Park Gate, Nazimabad', 4, 'reported', 0],
    ['ayesha@demo.local', 'Road', 'Broken speed breaker needs repair', 'The speed breaker near the school gate is broken into sharp pieces. Cars scrape and kids trip over it.', 24.9219, 67.0955, 'School Gate Road, Gulshan', 2, 'resolved', 3],
    ['bilal@demo.local', 'Garbage', 'Construction debris dumped on plot', 'Someone dumped construction debris on the empty plot. Dust blows into nearby homes all day.', 24.8155, 67.033, 'Empty Plot, Clifton Block 2', 3, 'in_progress', 2],
    ['fatima@demo.local', 'Other', 'Open manhole without cover', 'A manhole cover is missing on the service lane. Very dangerous for pedestrians and bikers at night.', 24.9071, 67.084, 'Service Lane, Gulshan Block 10', 5, 'reported', 4],
    ['usman@demo.local', 'Water', 'Sewage water standing on road', 'Sewage has been standing on the road for three days. Mosquitoes and smell are unbearable.', 24.875, 67.067, 'Block B, Nazimabad', 4, 'under_review', 1],
    ['ayesha@demo.local', 'Streetlight', 'Flickering light outside mosque', 'The streetlight outside the mosque flickers all night and then goes out. Needs a new bulb or wiring check.', 24.919, 67.089, 'Mosque Street, Gulshan', 2, 'resolved', 2],
    ['bilal@demo.local', 'Road', 'Cracked footpath slabs', 'Footpath slabs are cracked and uneven near the market. Elderly people keep stumbling.', 24.812, 67.0285, 'Market Road, Clifton', 3, 'reported', 0],
  ];

  const reportIds = [];
  for (const [email, cat, title, desc, lat, lng, addr, sev, status, daysAgo] of reports) {
    const { rows } = await pool.query(
      `INSERT INTO reports (user_id, category_id, title, description, latitude, longitude, address, severity, status, priority_score, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, NOW() - ($11 || ' days')::interval, NOW() - ($11 || ' days')::interval)
       RETURNING id`,
      [userIds[email], cats[cat], title, desc, lat, lng, addr, sev, status, sev * 2 + 1, String(daysAgo)]
    );
    const id = rows[0].id;
    reportIds.push(id);
    await pool.query(
      `INSERT INTO report_images (report_id, url) VALUES ($1, $2)`,
      [id, `https://picsum.photos/seed/fma${id}/900/600`]
    );
    await pool.query(
      `INSERT INTO status_history (report_id, old_status, new_status, changed_by, note, created_at)
       VALUES ($1, NULL, 'reported', $2, NULL, NOW() - ($3 || ' days')::interval)`,
      [id, userIds[email], String(daysAgo)]
    );
    if (status !== 'reported') {
      await pool.query(
        `INSERT INTO status_history (report_id, old_status, new_status, changed_by, note, created_at)
         VALUES ($1, 'reported', $2, $3, NULL, NOW() - interval '12 hours')`,
        [id, status === 'resolved' ? 'in_progress' : status, userIds['admin@demo.local']]
      );
    }
    if (status === 'resolved') {
      await pool.query(
        `UPDATE reports SET resolution_image_url = $2, resolution_note = 'Fixed by the area team. Verified on site.', resolved_by = $3, resolved_at = NOW() - interval '2 hours' WHERE id = $1`,
        [id, `https://picsum.photos/seed/fmafix${id}/900/600`, userIds['admin@demo.local']]
      );
      await pool.query(
        `INSERT INTO status_history (report_id, old_status, new_status, changed_by, note, created_at)
         VALUES ($1, 'in_progress', 'resolved', $2, 'Fixed by the area team. Verified on site.', NOW() - interval '2 hours')`,
        [id, userIds['admin@demo.local']]
      );
    }
  }

  // Supports (everyone supports a few, never their own).
  const supportPairs = [
    ['bilal@demo.local', 0], ['fatima@demo.local', 0], ['usman@demo.local', 0],
    ['ayesha@demo.local', 1], ['fatima@demo.local', 1],
    ['ayesha@demo.local', 3], ['bilal@demo.local', 3],
    ['ayesha@demo.local', 6], ['bilal@demo.local', 6], ['usman@demo.local', 6],
    ['fatima@demo.local', 7], ['ayesha@demo.local', 7],
  ];
  for (const [email, idx] of supportPairs) {
    await pool.query(
      'INSERT INTO supports (user_id, report_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',
      [userIds[email], reportIds[idx]]
    );
  }

  // Comments + notifications.
  const comments = [
    [0, 'bilal@demo.local', 'I pass this chowk daily — it got worse after the rain. Please fix soon.'],
    [0, 'fatima@demo.local', 'A bike slipped here yesterday evening. Very dangerous.'],
    [6, 'ayesha@demo.local', 'I put a branch over it for now so people can see it.'],
    [4, 'usman@demo.local', 'Thank you! The new speed breaker looks great.'],
  ];
  for (const [idx, email, body] of comments) {
    await pool.query(
      'INSERT INTO comments (report_id, user_id, body) VALUES ($1,$2,$3)',
      [reportIds[idx], userIds[email], body]
    );
  }

  console.log('Seeded users:', Object.keys(userIds).join(', '));
  console.log('Seeded reports:', reportIds.length);
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
