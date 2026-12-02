import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne, withTransaction } from '@/lib/db';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { applicationCreateSchema } from '@/lib/validations';
import { generateCode } from '@/lib/utils';
import { getApplicationFeeBreakdown } from '@/lib/services/finance';
import { dispatchNotification } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');

  if (user.userType === 'customer' && user.customerId) {
    const rows = await query<RowDataPacket[]>(
      `SELECT a.*, c.name AS country_name, c.slug AS country_slug, c.flag_url,
              vc.name AS visa_category_name, ag.company_name AS agent_company, ag.agent_code
       FROM applications a
       JOIN countries c ON c.id = a.country_id
       JOIN visa_categories vc ON vc.id = a.visa_category_id
       LEFT JOIN agents ag ON ag.id = a.agent_id
       WHERE a.customer_id = ? AND a.deleted_at IS NULL
         ${status ? 'AND a.status = ?' : ''}
       ORDER BY a.created_at DESC`,
      status ? [user.customerId, status] : [user.customerId]
    );
    return NextResponse.json({ items: rows });
  }

  if (user.userType === 'agent' && user.agentId) {
    const rows = await query<RowDataPacket[]>(
      `SELECT a.*, c.name AS country_name, vc.name AS visa_category_name,
              cu.customer_code, u.full_name AS customer_name
       FROM applications a
       JOIN customers cu ON cu.id = a.customer_id
       JOIN users u ON u.id = cu.user_id
       JOIN countries c ON c.id = a.country_id
       JOIN visa_categories vc ON vc.id = a.visa_category_id
       WHERE a.agent_id = ? AND a.deleted_at IS NULL
         ${status ? 'AND a.status = ?' : ''}
       ORDER BY a.created_at DESC`,
      status ? [user.agentId, status] : [user.agentId]
    );
    return NextResponse.json({ items: rows });
  }

  if (hasPermission(user, 'applications.read')) {
    const rows = await query<RowDataPacket[]>(
      `SELECT a.*, c.name AS country_name, vc.name AS visa_category_name,
              cu.customer_code, u.full_name AS customer_name, ag.company_name AS agent_company
       FROM applications a
       JOIN customers cu ON cu.id = a.customer_id
       JOIN users u ON u.id = cu.user_id
       JOIN countries c ON c.id = a.country_id
       JOIN visa_categories vc ON vc.id = a.visa_category_id
       LEFT JOIN agents ag ON ag.id = a.agent_id
       WHERE a.deleted_at IS NULL
         ${status ? 'AND a.status = ?' : ''}
       ORDER BY a.created_at DESC LIMIT 200`,
      status ? [status] : []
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

  const parsed = applicationCreateSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;

  // Verify selected agent is eligible (approved, verified, active subscription) if provided
  if (d.agentId) {
    const eligible = await queryOne<RowDataPacket>(
      `SELECT a.id FROM agents a
       JOIN subscriptions s ON s.agent_id = a.id
       WHERE a.id = ? AND a.is_verified = 1 AND a.approval_status = 'active'
         AND s.status IN ('active', 'trial', 'grace_period')
         AND (s.expires_at IS NULL OR s.expires_at > NOW())
       LIMIT 1`,
      [d.agentId]
    );
    if (!eligible) {
      return NextResponse.json(
        { error: 'Selected agent is not currently active or verified to accept new applications.' },
        { status: 400 }
      );
    }
  }

  const fees = await getApplicationFeeBreakdown({
    countryId: d.countryId,
    visaCategoryId: d.visaCategoryId,
    agentId: d.agentId ?? null,
  });

  const year = new Date().getUTCFullYear();
  const created = await withTransaction(async (conn) => {
    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO applications (
        application_code, customer_id, country_id, visa_category_id, agent_id, passport_id,
        travel_purpose, expected_travel_date, company_service_charge, agent_consultancy_charge,
        government_fee_info, tax_amount, total_payable, currency, payment_status, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'payment_pending')`,
      [
        `APP-${year}-TMP-${Date.now()}`,
        user.customerId,
        d.countryId,
        d.visaCategoryId,
        d.agentId ?? null,
        d.passportId ?? null,
        d.travelPurpose,
        d.expectedTravelDate || null,
        fees.companyServiceCharge,
        fees.agentConsultancyCharge,
        fees.governmentFeeInfo,
        fees.taxAmount,
        fees.totalPayable,
        fees.currency,
      ]
    );
    const appId = res.insertId;
    const appCode = generateCode(`APP-${year}`, appId, 6);

    await conn.execute('UPDATE applications SET application_code = ? WHERE id = ?', [
      appCode,
      appId,
    ]);
    await conn.execute(
      `INSERT INTO application_status_history (application_id, from_status, to_status, updated_by, remarks)
       VALUES (?, NULL, 'payment_pending', ?, 'Application created; awaiting service payment')`,
      [appId, user.id]
    );

    if (d.notes) {
      await conn.execute(
        `INSERT INTO application_notes (application_id, author_user_id, visibility, note)
         VALUES (?, ?, 'customer_visible', ?)`,
        [appId, user.id, d.notes]
      );
    }

    return { appId, appCode };
  });

  const country = await queryOne<RowDataPacket>('SELECT name FROM countries WHERE id = ?', [
    d.countryId,
  ]);
  await dispatchNotification({
    userId: user.id,
    eventKey: 'application_created',
    vars: { code: created.appCode, country: String(country?.name || 'Destination') },
    actionUrl: '/customer/applications',
  });

  const meta = await getRequestMeta();
  await logAudit({
    actorUserId: user.id,
    action: 'application.created',
    entityType: 'application',
    entityId: created.appId,
    ipAddress: meta.ipAddress,
  });

  return NextResponse.json(
    {
      id: created.appId,
      applicationCode: created.appCode,
      feeBreakdown: fees,
      message: 'Application created. Complete payment to assign and begin processing.',
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const applicationId = Number(body.applicationId);
  if (!applicationId) {
    return NextResponse.json({ error: 'applicationId required' }, { status: 400 });
  }

  const app = await queryOne<RowDataPacket>(
    `SELECT a.*, cu.user_id AS customer_user_id
     FROM applications a JOIN customers cu ON cu.id = a.customer_id
     WHERE a.id = ? AND a.deleted_at IS NULL LIMIT 1`,
    [applicationId]
  );
  if (!app) return NextResponse.json({ error: 'Application not found' }, { status: 404 });

  const isAssignedAgent = user.userType === 'agent' && Number(app.agent_id) === user.agentId;
  const isAdminManager = hasPermission(user, 'applications.manage');

  if (!isAssignedAgent && !isAdminManager) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (body.assignAgentId && isAdminManager) {
    const newAgentId = Number(body.assignAgentId);
    await execute('UPDATE applications SET agent_id = ?, status = ? WHERE id = ?', [
      newAgentId,
      app.payment_status === 'paid' ? 'agent_assigned' : app.status,
      applicationId,
    ]);
  }

  if (body.status) {
    const nextStatus = String(body.status);
    // Strict rule: Official visa_approved / visa_rejected requires authority decision reference
    if (
      (nextStatus === 'visa_approved' || nextStatus === 'visa_rejected') &&
      !String(body.authorityDecisionReference || '').trim()
    ) {
      return NextResponse.json(
        {
          error:
            'Official immigration authority decision reference number is required to record Visa Approved or Visa Rejected.',
        },
        { status: 400 }
      );
    }

    await execute(
      `UPDATE applications
       SET status = ?,
           authority_decision_reference = COALESCE(?, authority_decision_reference),
           authority_decision_date = COALESCE(?, authority_decision_date),
           completed_at = CASE WHEN ? IN ('completed', 'visa_approved', 'visa_rejected') THEN NOW() ELSE completed_at END
       WHERE id = ?`,
      [
        nextStatus,
        body.authorityDecisionReference ? String(body.authorityDecisionReference) : null,
        body.authorityDecisionDate ? String(body.authorityDecisionDate) : null,
        nextStatus,
        applicationId,
      ]
    );

    await execute(
      `INSERT INTO application_status_history (application_id, from_status, to_status, updated_by, remarks)
       VALUES (?, ?, ?, ?, ?)`,
      [applicationId, app.status, nextStatus, user.id, body.remarks ? String(body.remarks) : null]
    );

    await dispatchNotification({
      userId: Number(app.customer_user_id),
      eventKey: 'application_status_updated',
      vars: {
        code: String(app.application_code),
        status: nextStatus.replace(/_/g, ' '),
        remarks: body.remarks ? String(body.remarks) : '',
      },
      actionUrl: '/customer/applications',
    });
  }

  if (body.note) {
    const visibility =
      body.visibility === 'customer_visible' || body.visibility === 'agent_admin'
        ? String(body.visibility)
        : 'internal';
    await execute(
      `INSERT INTO application_notes (application_id, author_user_id, visibility, note)
       VALUES (?, ?, ?, ?)`,
      [applicationId, user.id, visibility, String(body.note)]
    );
  }

  await logAudit({
    actorUserId: user.id,
    action: 'application.updated',
    entityType: 'application',
    entityId: applicationId,
    details: { status: body.status },
  });

  return NextResponse.json({ message: 'Application updated successfully' });
}
