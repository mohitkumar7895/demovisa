import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne, withTransaction } from '@/lib/db';
import { leadCreateSchema } from '@/lib/validations';
import { sha256Hex } from '@/lib/crypto';
import { generateCode } from '@/lib/utils';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';
import { checkRateLimit } from '@/lib/services/rate-limit';
import { dispatchNotification } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');

  if (user.userType === 'agent' && user.agentId) {
    const rows = await query<RowDataPacket[]>(
      `SELECT l.*, c.name AS country_name, vc.name AS visa_name
       FROM leads l
       LEFT JOIN countries c ON c.id = l.country_id
       LEFT JOIN visa_categories vc ON vc.id = l.visa_category_id
       WHERE l.assigned_agent_id = ? AND l.deleted_at IS NULL
         ${status ? 'AND l.status = ?' : ''}
       ORDER BY l.created_at DESC LIMIT 100`,
      status ? [user.agentId, status] : [user.agentId]
    );
    return NextResponse.json({ items: rows });
  }

  if (!hasPermission(user, 'leads.read')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const rows = await query<RowDataPacket[]>(
    `SELECT l.*, c.name AS country_name, vc.name AS visa_name, a.company_name AS assigned_agent_name
     FROM leads l
     LEFT JOIN countries c ON c.id = l.country_id
     LEFT JOIN visa_categories vc ON vc.id = l.visa_category_id
     LEFT JOIN agents a ON a.id = l.assigned_agent_id
     WHERE l.deleted_at IS NULL
       ${status ? 'AND l.status = ?' : ''}
     ORDER BY l.created_at DESC LIMIT 200`,
    status ? [status] : []
  );
  return NextResponse.json({ items: rows });
}

export async function POST(req: NextRequest) {
  const meta = await getRequestMeta();
  const rl = checkRateLimit(`lead:${meta.ipAddress}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many submissions. Please wait.' }, { status: 429 });
  }

  const parsed = leadCreateSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid lead submission', details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const email = d.email.toLowerCase();
  const dedupHash = sha256Hex(`${email}|${d.countryId ?? 0}|${d.visaCategoryId ?? 0}`);

  const recentDup = await queryOne<RowDataPacket>(
    `SELECT id, lead_code FROM leads
     WHERE dedup_hash = ? AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR) AND deleted_at IS NULL
     LIMIT 1`,
    [dedupHash]
  );

  if (recentDup) {
    return NextResponse.json({
      message: 'Your inquiry is already registered with our team.',
      leadCode: recentDup.lead_code,
      deduplicated: true,
    });
  }

  const created = await withTransaction(async (conn) => {
    let assignedAgentId: number | null = null;
    if (d.preferredAgentId) {
      // Only assign if preferred agent is verified, active, and has valid subscription
      const [eligible] = await conn.execute<RowDataPacket[]>(
        `SELECT a.id, a.user_id FROM agents a
         JOIN subscriptions s ON s.agent_id = a.id
         WHERE a.id = ? AND a.is_verified = 1 AND a.approval_status = 'active'
           AND s.status IN ('active', 'trial', 'grace_period')
           AND (s.expires_at IS NULL OR s.expires_at > NOW())
         LIMIT 1`,
        [d.preferredAgentId]
      );
      if (eligible.length > 0) assignedAgentId = Number(eligible[0].id);
    }

    const [res] = await conn.execute<ResultSetHeader>(
      `INSERT INTO leads (source, full_name, email, phone, country_id, visa_category_id, preferred_agent_id, assigned_agent_id, message, status, dedup_hash, lead_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.source,
        d.fullName,
        email,
        d.phone || null,
        d.countryId ?? null,
        d.visaCategoryId ?? null,
        d.preferredAgentId ?? null,
        assignedAgentId,
        d.message || null,
        assignedAgentId ? 'assigned' : 'new',
        dedupHash,
        `LD-TMP-${Date.now()}`,
      ]
    );
    const leadId = res.insertId;
    const leadCode = generateCode('LD', leadId, 6);
    await conn.execute('UPDATE leads SET lead_code = ? WHERE id = ?', [leadCode, leadId]);

    if (assignedAgentId) {
      await conn.execute(
        `INSERT INTO lead_assignments (lead_id, agent_id, assignment_type, notes)
         VALUES (?, ?, 'customer_selected', 'Customer selected agent during inquiry')`,
        [leadId, assignedAgentId]
      );
    }

    return { leadId, leadCode, assignedAgentId };
  });

  if (created.assignedAgentId) {
    const ag = await queryOne<RowDataPacket>('SELECT user_id FROM agents WHERE id = ?', [
      created.assignedAgentId,
    ]);
    if (ag) {
      await dispatchNotification({
        userId: Number(ag.user_id),
        eventKey: 'lead_assigned',
        vars: { code: created.leadCode, country: String(d.countryId || 'Global') },
        actionUrl: '/agent/leads',
      });
    }
  }

  return NextResponse.json(
    {
      message: 'Consultation inquiry submitted successfully.',
      leadCode: created.leadCode,
    },
    { status: 201 }
  );
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const leadId = Number(body.id);
  if (!leadId) return NextResponse.json({ error: 'Lead id required' }, { status: 400 });

  const lead = await queryOne<RowDataPacket>('SELECT * FROM leads WHERE id = ? LIMIT 1', [leadId]);
  if (!lead) return NextResponse.json({ error: 'Lead not found' }, { status: 404 });

  if (user.userType === 'agent') {
    if (Number(lead.assigned_agent_id) !== user.agentId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (body.status) {
      await execute('UPDATE leads SET status = ? WHERE id = ?', [String(body.status), leadId]);
    }
    if (body.followupNote) {
      await execute(
        'INSERT INTO lead_followups (lead_id, user_id, reminder_at, note) VALUES (?, ?, ?, ?)',
        [leadId, user.id, body.reminderAt || null, String(body.followupNote)]
      );
    }
    return NextResponse.json({ message: 'Lead updated' });
  }

  if (!hasPermission(user, 'leads.manage')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (body.assignedAgentId) {
    const agentId = Number(body.assignedAgentId);
    await execute("UPDATE leads SET assigned_agent_id = ?, status = 'assigned' WHERE id = ?", [
      agentId,
      leadId,
    ]);
    await execute(
      `INSERT INTO lead_assignments (lead_id, agent_id, assigned_by, assignment_type, notes)
       VALUES (?, ?, ?, 'manual', ?)`,
      [leadId, agentId, user.id, body.notes ? String(body.notes) : 'Assigned by admin']
    );
    const ag = await queryOne<RowDataPacket>('SELECT user_id FROM agents WHERE id = ?', [agentId]);
    if (ag) {
      await dispatchNotification({
        userId: Number(ag.user_id),
        eventKey: 'lead_assigned',
        vars: { code: String(lead.lead_code), country: 'Assigned Inquiry' },
        actionUrl: '/agent/leads',
      });
    }
  } else if (body.status) {
    await execute('UPDATE leads SET status = ? WHERE id = ?', [String(body.status), leadId]);
  }

  await logAudit({
    actorUserId: user.id,
    action: 'lead.updated',
    entityType: 'lead',
    entityId: leadId,
  });

  return NextResponse.json({ message: 'Lead updated' });
}
