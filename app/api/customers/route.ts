import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { reviewCreateSchema } from '@/lib/validations';
import { logAudit } from '@/lib/services/audit';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  if (searchParams.get('scope') === 'admin') {
    if (!hasPermission(user, 'customers.read')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const items = await query<RowDataPacket[]>(
      `SELECT c.*, u.full_name, u.email, u.phone_country_code, u.phone_number, u.status AS user_status, u.created_at AS joined_at,
              (SELECT COUNT(*) FROM applications a WHERE a.customer_id = c.id AND a.deleted_at IS NULL) AS application_count
       FROM customers c
       JOIN users u ON u.id = c.user_id
       WHERE c.deleted_at IS NULL
       ORDER BY c.created_at DESC LIMIT 200`
    );
    return NextResponse.json({ items });
  }

  if (user.userType !== 'customer' || !user.customerId) {
    return NextResponse.json({ error: 'Customer account required' }, { status: 403 });
  }

  const profile = await queryOne<RowDataPacket>(
    `SELECT c.*, u.full_name, u.email, u.phone_country_code, u.phone_number, u.email_verified_at, u.phone_verified_at,
            cp.date_of_birth, cp.gender, cp.occupation, cp.education_level, cp.address_line1, cp.city AS profile_city
     FROM customers c
     JOIN users u ON u.id = c.user_id
     LEFT JOIN customer_profiles cp ON cp.customer_id = c.id
     WHERE c.id = ? LIMIT 1`,
    [user.customerId]
  );

  const statsRow = await queryOne<RowDataPacket>(
    `SELECT
      (SELECT COUNT(*) FROM applications WHERE customer_id = ? AND deleted_at IS NULL) AS total_applications,
      (SELECT COUNT(*) FROM applications WHERE customer_id = ? AND deleted_at IS NULL AND status NOT IN ('completed','cancelled','visa_approved','visa_rejected')) AS active_applications,
      (SELECT COUNT(*) FROM documents WHERE customer_id = ? AND deleted_at IS NULL AND review_status IN ('pending','rejected','resubmission_required')) AS pending_documents,
      (SELECT verification_status FROM passports WHERE customer_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1) AS passport_status,
      (SELECT COUNT(*) FROM appointments WHERE customer_id = ? AND status IN ('pending','confirmed') AND scheduled_start_utc > NOW()) AS upcoming_appointments,
      (SELECT COALESCE(SUM(total_amount), 0) FROM payments WHERE customer_id = ? AND status = 'paid') AS total_paid,
      (SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0) AS unread_notifications`,
    [
      user.customerId,
      user.customerId,
      user.customerId,
      user.customerId,
      user.customerId,
      user.customerId,
      user.id,
    ]
  );

  const savedAgents = await query<RowDataPacket[]>(
    `SELECT a.id, a.agent_code, a.company_name, a.slug, a.consultation_fee, a.currency, a.rating_avg, u.full_name
     FROM saved_agents sa
     JOIN agents a ON a.id = sa.agent_id
     JOIN users u ON u.id = a.user_id
     WHERE sa.customer_id = ?`,
    [user.customerId]
  );

  const recentActivity = await query<RowDataPacket[]>(
    `SELECT title, message, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 8`,
    [user.id]
  );

  return NextResponse.json({
    profile,
    stats: statsRow,
    savedAgents,
    recentActivity,
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.userType !== 'customer' || !user.customerId) {
    return NextResponse.json({ error: 'Customer account required' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || '');

  if (action === 'toggle_saved_agent') {
    const agentId = Number(body.agentId);
    if (!agentId) return NextResponse.json({ error: 'agentId required' }, { status: 400 });
    const exists = await queryOne<RowDataPacket>(
      'SELECT 1 FROM saved_agents WHERE customer_id = ? AND agent_id = ?',
      [user.customerId, agentId]
    );
    if (exists) {
      await execute('DELETE FROM saved_agents WHERE customer_id = ? AND agent_id = ?', [
        user.customerId,
        agentId,
      ]);
      return NextResponse.json({ saved: false });
    }
    await execute('INSERT IGNORE INTO saved_agents (customer_id, agent_id) VALUES (?, ?)', [
      user.customerId,
      agentId,
    ]);
    return NextResponse.json({ saved: true });
  }

  if (action === 'submit_review') {
    const parsed = reviewCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid review input' }, { status: 400 });
    }
    const app = await queryOne<RowDataPacket>(
      `SELECT id, agent_id, status FROM applications
       WHERE id = ? AND customer_id = ? AND agent_id IS NOT NULL LIMIT 1`,
      [parsed.data.applicationId, user.customerId]
    );
    if (!app) {
      return NextResponse.json(
        { error: 'Verified application with assigned agent is required to submit a review' },
        { status: 400 }
      );
    }

    await execute(
      `INSERT INTO reviews (customer_id, agent_id, application_id, rating, title, comment, is_verified_purchase, is_published)
       VALUES (?, ?, ?, ?, ?, ?, 1, 1)
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), title = VALUES(title), comment = VALUES(comment)`,
      [
        user.customerId,
        app.agent_id,
        app.id,
        parsed.data.rating,
        parsed.data.title || null,
        parsed.data.comment,
      ]
    );

    await execute(
      `UPDATE agents a
       SET rating_avg = (SELECT COALESCE(AVG(rating), 0) FROM reviews r WHERE r.agent_id = a.id AND r.is_published = 1),
           rating_count = (SELECT COUNT(*) FROM reviews r WHERE r.agent_id = a.id AND r.is_published = 1)
       WHERE a.id = ?`,
      [app.agent_id]
    );

    return NextResponse.json({ message: 'Thank you for your verified review.' }, { status: 201 });
  }

  if (action === 'request_deletion') {
    await execute(
      `INSERT INTO data_deletion_requests (user_id, reason, status) VALUES (?, ?, 'pending')`,
      [user.id, body.reason ? String(body.reason) : 'Customer requested account deletion']
    );
    await execute("UPDATE customers SET status = 'deletion_requested' WHERE id = ?", [
      user.customerId,
    ]);
    await logAudit({
      actorUserId: user.id,
      action: 'customer.deletion_requested',
      entityType: 'customer',
      entityId: user.customerId,
    });
    return NextResponse.json({ message: 'Account deletion request recorded for compliance review.' });
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.userType !== 'customer' || !user.customerId) {
    return NextResponse.json({ error: 'Customer account required' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  await execute(
    `UPDATE users SET full_name = COALESCE(?, full_name), phone_number = COALESCE(?, phone_number) WHERE id = ?`,
    [body.fullName || null, body.phoneNumber || null, user.id]
  );
  await execute(
    `UPDATE customers SET nationality = COALESCE(?, nationality), current_country = COALESCE(?, current_country), state = COALESCE(?, state), city = COALESCE(?, city) WHERE id = ?`,
    [body.nationality || null, body.currentCountry || null, body.state || null, body.city || null, user.customerId]
  );
  await execute(
    `UPDATE customer_profiles SET occupation = COALESCE(?, occupation), education_level = COALESCE(?, education_level), address_line1 = COALESCE(?, address_line1) WHERE customer_id = ?`,
    [body.occupation || null, body.educationLevel || null, body.addressLine1 || null, user.customerId]
  );

  return NextResponse.json({ message: 'Profile updated successfully' });
}
