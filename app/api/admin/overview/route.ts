import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne, withTransaction } from '@/lib/db';
import { getCurrentUser, hashPassword } from '@/lib/auth';
import { hasPermission, requirePermission } from '@/lib/permissions';
import { sanitizeRichHtml } from '@/lib/services/sanitize';
import { dispatchNotification } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';
import { generateCode } from '@/lib/utils';

export async function GET(req: NextRequest) {
  const auth = await requirePermission('dashboard.view');
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const section = searchParams.get('section') || 'overview';

  if (section === 'overview') {
    const stats = await queryOne<RowDataPacket>(
      `SELECT
        (SELECT COUNT(*) FROM customers WHERE deleted_at IS NULL) AS total_customers,
        (SELECT COUNT(*) FROM agents WHERE deleted_at IS NULL) AS total_agents,
        (SELECT COUNT(*) FROM agents WHERE is_verified = 1 AND deleted_at IS NULL) AS verified_agents,
        (SELECT COUNT(*) FROM subscriptions WHERE status IN ('active','trial','grace_period')) AS active_subscriptions,
        (SELECT COUNT(*) FROM subscriptions WHERE status = 'expired') AS expired_subscriptions,
        (SELECT COUNT(*) FROM countries WHERE is_active = 1) AS total_countries,
        (SELECT COUNT(*) FROM country_visa_services WHERE is_active = 1) AS total_visa_services,
        (SELECT COUNT(*) FROM applications WHERE deleted_at IS NULL) AS total_applications,
        (SELECT COUNT(*) FROM applications WHERE deleted_at IS NULL AND status IN ('submitted','payment_pending','documents_pending','under_review')) AS pending_applications,
        (SELECT COUNT(*) FROM passports WHERE deleted_at IS NULL AND verification_status IN ('pending_review','under_verification')) AS pending_passports,
        (SELECT COUNT(*) FROM agent_kyc WHERE status IN ('pending','under_review')) AS pending_agent_kyc,
        (SELECT COUNT(*) FROM leads WHERE deleted_at IS NULL) AS total_leads,
        (SELECT COUNT(*) FROM leads WHERE status = 'converted' AND deleted_at IS NULL) AS converted_leads,
        (SELECT COALESCE(SUM(total_amount), 0) FROM payments WHERE status = 'paid') AS total_revenue,
        (SELECT COALESCE(SUM(total_amount), 0) FROM payments WHERE status = 'paid' AND paid_at >= DATE_FORMAT(NOW(), '%Y-%m-01')) AS monthly_revenue,
        (SELECT COUNT(*) FROM payments WHERE status IN ('pending','processing')) AS pending_payments`
    );

    const monthlySeries = await query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(paid_at, '%Y-%m') AS month,
              SUM(total_amount) AS revenue,
              COUNT(*) AS transactions
       FROM payments
       WHERE status = 'paid' AND paid_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(paid_at, '%Y-%m')
       ORDER BY month ASC`
    );

    const recentTransactions = await query<RowDataPacket[]>(
      `SELECT p.id, p.payment_code, p.charge_type, p.total_amount, p.currency, p.status, p.created_at, u.full_name
       FROM payments p JOIN users u ON u.id = p.user_id
       ORDER BY p.created_at DESC LIMIT 10`
    );

    const recentActivities = await query<RowDataPacket[]>(
      `SELECT al.*, u.full_name AS actor_name
       FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_user_id
       ORDER BY al.created_at DESC LIMIT 12`
    );

    return NextResponse.json({
      stats,
      monthlySeries,
      recentTransactions,
      recentActivities,
    });
  }

  if (section === 'kyc') {
    const perm = await requirePermission('kyc.review');
    if (perm.errorResponse) return perm.errorResponse;
    const items = await query<RowDataPacket[]>(
      `SELECT a.id AS agent_id, a.agent_code, a.company_name, a.approval_status, a.is_verified,
              u.full_name, u.email, ak.business_registration_number, ak.tax_registration_number,
              ak.identity_doc_key, ak.business_doc_key, ak.address_doc_key, ak.status AS kyc_status,
              ak.rejection_reason, ak.submitted_at,
              al.license_number, al.issuing_authority, al.expiry_date, al.verification_status AS license_status
       FROM agents a
       JOIN users u ON u.id = a.user_id
       LEFT JOIN agent_kyc ak ON ak.agent_id = a.id
       LEFT JOIN agent_licenses al ON al.agent_id = a.id
       WHERE a.deleted_at IS NULL
       ORDER BY FIELD(ak.status, 'pending', 'under_review', 'resubmission_required', 'rejected', 'approved'), a.id DESC`
    );
    return NextResponse.json({ items });
  }

  if (section === 'cms') {
    const perm = await requirePermission('cms.manage');
    if (perm.errorResponse) return perm.errorResponse;
    const [pages, sections, menus, blogs, faqs, testimonials, seoPages, settings] = await Promise.all([
      query<RowDataPacket[]>('SELECT * FROM website_pages ORDER BY id ASC'),
      query<RowDataPacket[]>('SELECT * FROM website_sections ORDER BY page_slug, display_order ASC'),
      query<RowDataPacket[]>('SELECT * FROM navigation_menus ORDER BY location, display_order ASC'),
      query<RowDataPacket[]>('SELECT * FROM blogs ORDER BY created_at DESC LIMIT 100'),
      query<RowDataPacket[]>('SELECT * FROM faqs ORDER BY scope, display_order ASC'),
      query<RowDataPacket[]>('SELECT * FROM testimonials ORDER BY id DESC'),
      query<RowDataPacket[]>('SELECT * FROM seo_pages ORDER BY route_path ASC'),
      query<RowDataPacket[]>('SELECT * FROM settings ORDER BY setting_group, setting_key ASC'),
    ]);
    return NextResponse.json({
      pages,
      sections,
      menus,
      blogs,
      faqs,
      testimonials,
      seoPages,
      settings,
    });
  }

  if (section === 'finance') {
    const perm = await requirePermission('payments.read');
    if (perm.errorResponse) return perm.errorResponse;
    const [commissions, settlements, refunds, ledger] = await Promise.all([
      query<RowDataPacket[]>('SELECT * FROM commissions ORDER BY id ASC'),
      query<RowDataPacket[]>(
        `SELECT s.*, a.company_name, a.agent_code FROM settlements s JOIN agents a ON a.id = s.agent_id ORDER BY s.created_at DESC`
      ),
      query<RowDataPacket[]>(
        `SELECT r.*, p.payment_code FROM refunds r JOIN payments p ON p.id = r.payment_id ORDER BY r.created_at DESC`
      ),
      query<RowDataPacket[]>('SELECT * FROM financial_ledger ORDER BY created_at DESC LIMIT 100'),
    ]);
    return NextResponse.json({ commissions, settlements, refunds, ledger });
  }

  if (section === 'staff') {
    const perm = await requirePermission('staff.manage');
    if (perm.errorResponse) return perm.errorResponse;
    const [staff, roles, permissions, auditLogs] = await Promise.all([
      query<RowDataPacket[]>(
        `SELECT u.id, u.email, u.full_name, u.status, u.mfa_enabled, u.last_login_at,
                GROUP_CONCAT(r.slug) AS role_slugs
         FROM users u
         LEFT JOIN user_roles ur ON ur.user_id = u.id
         LEFT JOIN roles r ON r.id = ur.role_id
         WHERE u.user_type = 'staff' AND u.deleted_at IS NULL
         GROUP BY u.id`
      ),
      query<RowDataPacket[]>('SELECT * FROM roles ORDER BY id ASC'),
      query<RowDataPacket[]>('SELECT * FROM permissions ORDER BY module, code ASC'),
      query<RowDataPacket[]>(
        `SELECT al.*, u.email AS actor_email FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_user_id ORDER BY al.created_at DESC LIMIT 150`
      ),
    ]);
    return NextResponse.json({ staff, roles, permissions, auditLogs });
  }

  if (section === 'export') {
    const perm = await requirePermission('reports.view');
    if (perm.errorResponse) return perm.errorResponse;
    const reportType = searchParams.get('report') || 'applications';
    const format = searchParams.get('format') || 'csv';

    let rows: RowDataPacket[] = [];
    if (reportType === 'applications') {
      rows = await query<RowDataPacket[]>(
        `SELECT a.application_code, c.name AS country, vc.name AS visa_type, a.status, a.payment_status,
                a.company_service_charge, a.agent_consultancy_charge, a.tax_amount, a.total_payable, a.created_at
         FROM applications a
         JOIN countries c ON c.id = a.country_id
         JOIN visa_categories vc ON vc.id = a.visa_category_id
         WHERE a.deleted_at IS NULL ORDER BY a.created_at DESC`
      );
    } else if (reportType === 'payments') {
      rows = await query<RowDataPacket[]>(
        `SELECT payment_code, charge_type, subtotal, tax_amount, total_amount, currency, status, paid_at
         FROM payments ORDER BY created_at DESC`
      );
    } else if (reportType === 'agents') {
      rows = await query<RowDataPacket[]>(
        `SELECT agent_code, company_name, approval_status, is_verified, years_experience, consultation_fee, rating_avg
         FROM agents WHERE deleted_at IS NULL ORDER BY id DESC`
      );
    } else if (reportType === 'leads') {
      rows = await query<RowDataPacket[]>(
        `SELECT lead_code, source, status, created_at FROM leads WHERE deleted_at IS NULL ORDER BY created_at DESC`
      );
    }

    const headers = rows.length > 0 ? Object.keys(rows[0]) : ['no_data'];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')
      ),
    ];
    const csvContent = csvLines.join('\n');

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': format === 'excel' ? 'application/vnd.ms-excel; charset=utf-8' : 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="border-${reportType}-report.${format === 'excel' ? 'xls' : 'csv'}"`,
      },
    });
  }

  return NextResponse.json({ error: 'Unknown admin section' }, { status: 400 });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.userType !== 'staff') {
    return NextResponse.json({ error: 'Staff access required' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || '');

  if (action === 'review_kyc') {
    if (!hasPermission(user, 'kyc.review')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const agentId = Number(body.agentId);
    const decision = String(body.decision); // approved | rejected | resubmission_required
    const remarks = String(body.remarks || '').trim();
    if (!agentId || !['approved', 'rejected', 'resubmission_required'].includes(decision)) {
      return NextResponse.json({ error: 'Invalid KYC decision' }, { status: 400 });
    }
    if (decision !== 'approved' && !remarks) {
      return NextResponse.json({ error: 'Rejection reason required' }, { status: 400 });
    }

    const agent = await queryOne<RowDataPacket>('SELECT user_id FROM agents WHERE id = ? LIMIT 1', [
      agentId,
    ]);
    if (!agent) return NextResponse.json({ error: 'Agent not found' }, { status: 404 });

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE agent_kyc SET status = ?, reviewed_by = ?, reviewed_at = NOW(), review_notes = ?, rejection_reason = ? WHERE agent_id = ?`,
        [decision, user.id, remarks || null, decision === 'approved' ? null : remarks, agentId]
      );
      if (decision === 'approved') {
        await conn.execute(
          `UPDATE agent_licenses SET verification_status = 'verified', verified_by = ?, verified_at = NOW() WHERE agent_id = ?`,
          [user.id, agentId]
        );
        // Check if agent already has an active subscription
        const [subs] = await conn.execute<RowDataPacket[]>(
          `SELECT id FROM subscriptions WHERE agent_id = ? AND status IN ('active','trial','grace_period') AND (expires_at IS NULL OR expires_at > NOW()) LIMIT 1`,
          [agentId]
        );
        const approvalStatus = subs.length > 0 ? 'active' : 'subscription_pending';
        await conn.execute(
          `UPDATE agents SET is_verified = 1, approval_status = ?, verified_at = NOW(), verified_by = ?, rejection_reason = NULL WHERE id = ?`,
          [approvalStatus, user.id, agentId]
        );
      } else {
        await conn.execute(
          `UPDATE agents SET is_verified = 0, approval_status = 'rejected', rejection_reason = ? WHERE id = ?`,
          [remarks, agentId]
        );
      }
    });

    await dispatchNotification({
      userId: Number(agent.user_id),
      eventKey: 'agent_kyc_status',
      vars: { status: decision.toUpperCase(), remarks },
      actionUrl: decision === 'approved' ? '/agent/subscriptions' : '/agent/kyc',
    });

    await logAudit({
      actorUserId: user.id,
      action: `agent.kyc_${decision}`,
      entityType: 'agent',
      entityId: agentId,
      details: { remarks },
    });

    return NextResponse.json({ message: `Agent KYC ${decision}` });
  }

  if (action === 'save_cms_page') {
    if (!hasPermission(user, 'cms.manage')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const cleanHtml = sanitizeRichHtml(String(body.contentHtml || ''));
    await execute(
      `UPDATE website_pages SET title = COALESCE(?, title), content_html = ?, status = 'published', published_at = NOW(), updated_by = ? WHERE slug = ?`,
      [body.title || null, cleanHtml, user.id, String(body.slug)]
    );
    await logAudit({ actorUserId: user.id, action: 'cms.page_updated', entityType: 'website_page', entityId: String(body.slug) });
    return NextResponse.json({ message: 'Page published' });
  }

  if (action === 'save_setting') {
    if (!hasPermission(user, 'settings.manage') && !hasPermission(user, 'cms.manage')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const key = String(body.key || '').trim();
    if (!key) return NextResponse.json({ error: 'Setting key required' }, { status: 400 });
    await execute(
      `INSERT INTO settings (setting_key, setting_group, setting_value, is_public)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
      [key, String(body.group || 'general'), String(body.value ?? ''), body.isPublic ? 1 : 0]
    );
    return NextResponse.json({ message: 'Setting saved' });
  }

  if (action === 'save_blog') {
    if (!hasPermission(user, 'cms.manage')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const title = String(body.title || '').trim();
    const slug = String(body.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    const cleanHtml = sanitizeRichHtml(String(body.contentHtml || ''));
    await execute(
      `INSERT INTO blogs (slug, title, excerpt, content_html, post_type, author_user_id, status, published_at)
       VALUES (?, ?, ?, ?, ?, ?, 'published', NOW())
       ON DUPLICATE KEY UPDATE title = VALUES(title), excerpt = VALUES(excerpt), content_html = VALUES(content_html)`,
      [slug, title, body.excerpt || null, cleanHtml, body.postType === 'news' ? 'news' : 'blog', user.id]
    );
    return NextResponse.json({ message: 'Article published' }, { status: 201 });
  }

  if (action === 'create_staff') {
    if (!hasPermission(user, 'staff.manage')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    const roleSlug = String(body.roleSlug || 'support_staff');
    if (!email || password.length < 10 || !fullName) {
      return NextResponse.json({ error: 'Valid email, name, and 10+ char password required' }, { status: 400 });
    }
    const pwHash = await hashPassword(password);
    const createdId = await withTransaction(async (conn) => {
      const [uRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO users (uuid, email, password_hash, full_name, user_type, status, email_verified_at)
         VALUES (UUID(), ?, ?, ?, 'staff', 'active', NOW())`,
        [email, pwHash, fullName]
      );
      const [rRows] = await conn.execute<RowDataPacket[]>('SELECT id FROM roles WHERE slug = ? LIMIT 1', [
        roleSlug,
      ]);
      if (rRows.length > 0) {
        await conn.execute('INSERT INTO user_roles (user_id, role_id, assigned_by) VALUES (?, ?, ?)', [
          uRes.insertId,
          rRows[0].id,
          user.id,
        ]);
      }
      return uRes.insertId;
    });
    return NextResponse.json({ id: createdId, message: 'Staff member created' }, { status: 201 });
  }

  if (action === 'create_settlement') {
    if (!hasPermission(user, 'settlements.manage')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const agentId = Number(body.agentId);
    const pending = await queryOne<RowDataPacket>(
      `SELECT COALESCE(SUM(net_earning), 0) AS total FROM agent_earnings WHERE agent_id = ? AND settlement_status = 'pending'`,
      [agentId]
    );
    const amount = Number(pending?.total ?? 0);
    if (amount <= 0) {
      return NextResponse.json({ error: 'No pending earnings to settle for this agent' }, { status: 400 });
    }
    const settlementId = await withTransaction(async (conn) => {
      const [res] = await conn.execute<ResultSetHeader>(
        `INSERT INTO settlements (settlement_code, agent_id, amount, currency, status, initiated_by, notes)
         VALUES (?, ?, ?, 'INR', 'pending', ?, ?)`,
        [`STL-TMP-${Date.now()}`, agentId, amount, user.id, body.notes ? String(body.notes) : 'Admin initiated settlement']
      );
      const code = generateCode('STL', res.insertId, 6);
      await conn.execute('UPDATE settlements SET settlement_code = ? WHERE id = ?', [code, res.insertId]);
      await conn.execute(
        `UPDATE agent_earnings SET settlement_status = 'included_in_settlement', settlement_id = ? WHERE agent_id = ? AND settlement_status = 'pending'`,
        [res.insertId, agentId]
      );
      return res.insertId;
    });
    return NextResponse.json({ id: settlementId, message: 'Settlement record created' }, { status: 201 });
  }

  return NextResponse.json({ error: 'Unsupported admin action' }, { status: 400 });
}
