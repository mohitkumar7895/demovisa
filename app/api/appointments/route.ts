import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne, withTransaction } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { appointmentCreateSchema } from '@/lib/validations';
import { generateCode } from '@/lib/utils';
import { dispatchNotification } from '@/lib/services/notifications';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  if (user.userType === 'customer' && user.customerId) {
    const rows = await query<RowDataPacket[]>(
      `SELECT ap.*, ag.company_name AS agent_company, u.full_name AS agent_name,
              c.name AS country_name, vc.name AS visa_name
       FROM appointments ap
       JOIN agents ag ON ag.id = ap.agent_id
       JOIN users u ON u.id = ag.user_id
       LEFT JOIN countries c ON c.id = ap.country_id
       LEFT JOIN visa_categories vc ON vc.id = ap.visa_category_id
       WHERE ap.customer_id = ?
       ORDER BY ap.scheduled_start_utc DESC`,
      [user.customerId]
    );
    return NextResponse.json({ items: rows });
  }

  if (user.userType === 'agent' && user.agentId) {
    const rows = await query<RowDataPacket[]>(
      `SELECT ap.*, cu.customer_code, u.full_name AS customer_name,
              c.name AS country_name, vc.name AS visa_name
       FROM appointments ap
       JOIN customers cu ON cu.id = ap.customer_id
       JOIN users u ON u.id = cu.user_id
       LEFT JOIN countries c ON c.id = ap.country_id
       LEFT JOIN visa_categories vc ON vc.id = ap.visa_category_id
       WHERE ap.agent_id = ?
       ORDER BY ap.scheduled_start_utc DESC`,
      [user.agentId]
    );
    return NextResponse.json({ items: rows });
  }

  if (hasPermission(user, 'appointments.manage')) {
    const rows = await query<RowDataPacket[]>(
      `SELECT ap.*, ag.company_name AS agent_company, cu.customer_code, u.full_name AS customer_name
       FROM appointments ap
       JOIN agents ag ON ag.id = ap.agent_id
       JOIN customers cu ON cu.id = ap.customer_id
       JOIN users u ON u.id = cu.user_id
       ORDER BY ap.scheduled_start_utc DESC LIMIT 200`
    );
    return NextResponse.json({ items: rows });
  }

  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.userType !== 'customer' || !user.customerId) {
    return NextResponse.json({ error: 'Customer account required' }, { status: 403 });
  }

  const parsed = appointmentCreateSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const startUtc = new Date(d.scheduledStartUtc);
  const endUtc = new Date(startUtc.getTime() + d.durationMinutes * 60 * 1000);
  if (startUtc.getTime() <= Date.now()) {
    return NextResponse.json({ error: 'Consultation slot must be in the future' }, { status: 400 });
  }

  const agent = await queryOne<RowDataPacket>(
    `SELECT a.id, a.user_id, a.consultation_fee, a.is_verified, a.approval_status, ap.business_address
     FROM agents a
     LEFT JOIN agent_profiles ap ON ap.agent_id = a.id
     JOIN subscriptions s ON s.agent_id = a.id
     WHERE a.id = ? AND a.is_verified = 1 AND a.approval_status = 'active'
       AND s.status IN ('active', 'trial', 'grace_period')
       AND (s.expires_at IS NULL OR s.expires_at > NOW())
     LIMIT 1`,
    [d.agentId]
  );
  if (!agent) {
    return NextResponse.json({ error: 'Selected agent is not available for consultations' }, { status: 400 });
  }

  try {
    const created = await withTransaction(async (conn) => {
      // Prevent duplicate or overlapping bookings for the agent
      const [conflicts] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM appointments
         WHERE agent_id = ?
           AND status IN ('pending', 'confirmed', 'rescheduled')
           AND scheduled_start_utc < ?
           AND scheduled_end_utc > ?
         LIMIT 1 FOR UPDATE`,
        [d.agentId, endUtc, startUtc]
      );
      if (conflicts.length > 0) {
        throw new Error('SLOT_CONFLICT');
      }

      const fee = Number(agent.consultation_fee || 0);
      const paymentStatus = fee > 0 ? 'pending' : 'not_required';
      const initialStatus = fee > 0 ? 'pending' : 'confirmed';

      const [res] = await conn.execute<ResultSetHeader>(
        `INSERT INTO appointments (
          appointment_code, customer_id, agent_id, application_id, country_id, visa_category_id,
          mode, scheduled_start_utc, scheduled_end_utc, customer_timezone, consultation_fee,
          payment_status, office_address, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `APT-TMP-${Date.now()}`,
          user.customerId,
          d.agentId,
          d.applicationId ?? null,
          d.countryId ?? null,
          d.visaCategoryId ?? null,
          d.mode,
          startUtc,
          endUtc,
          d.customerTimezone,
          fee,
          paymentStatus,
          d.mode === 'offline' ? agent.business_address : null,
          initialStatus,
          d.notes || null,
        ]
      );
      const apptCode = generateCode('APT', res.insertId, 6);
      await conn.execute('UPDATE appointments SET appointment_code = ? WHERE id = ?', [
        apptCode,
        res.insertId,
      ]);
      return { id: res.insertId, apptCode, fee };
    });

    await dispatchNotification({
      userId: Number(agent.user_id),
      eventKey: 'appointment_booked',
      vars: { code: created.apptCode, start_time: startUtc.toISOString() },
      actionUrl: '/agent/appointments',
    });

    return NextResponse.json(
      {
        id: created.id,
        appointmentCode: created.apptCode,
        consultationFee: created.fee,
        message: 'Consultation booked successfully.',
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message === 'SLOT_CONFLICT') {
      return NextResponse.json(
        { error: 'This time slot overlaps with an existing consultation. Choose another time.' },
        { status: 409 }
      );
    }
    throw err;
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const appointmentId = Number(body.appointmentId);
  if (!appointmentId) return NextResponse.json({ error: 'appointmentId required' }, { status: 400 });

  const appt = await queryOne<RowDataPacket>(
    'SELECT * FROM appointments WHERE id = ? LIMIT 1',
    [appointmentId]
  );
  if (!appt) return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });

  const isOwnerCustomer = user.customerId && Number(appt.customer_id) === user.customerId;
  const isOwnerAgent = user.agentId && Number(appt.agent_id) === user.agentId;
  if (!isOwnerCustomer && !isOwnerAgent && !hasPermission(user, 'appointments.manage')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  await execute(
    `UPDATE appointments
     SET status = COALESCE(?, status),
         meeting_link = COALESCE(?, meeting_link),
         cancellation_reason = COALESCE(?, cancellation_reason),
         scheduled_start_utc = COALESCE(?, scheduled_start_utc),
         scheduled_end_utc = COALESCE(?, scheduled_end_utc)
     WHERE id = ?`,
    [
      body.status ? String(body.status) : null,
      body.meetingLink ? String(body.meetingLink) : null,
      body.cancellationReason ? String(body.cancellationReason) : null,
      body.scheduledStartUtc ? new Date(String(body.scheduledStartUtc)) : null,
      body.scheduledEndUtc ? new Date(String(body.scheduledEndUtc)) : null,
      appointmentId,
    ]
  );

  return NextResponse.json({ message: 'Appointment updated' });
}
