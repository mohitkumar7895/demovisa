import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.userType !== 'agent' || !user.agentId) {
    return NextResponse.json({ error: 'Agent account required' }, { status: 403 });
  }

  const agent = await queryOne<RowDataPacket>(
    `SELECT a.*, u.full_name, u.email, u.phone_country_code, u.phone_number,
            ap.company_logo_url, ap.profile_photo_url, ap.website_url, ap.business_address,
            ap.country, ap.state, ap.city, ap.headline, ap.about, ap.languages_spoken,
            ak.status AS kyc_status, ak.business_registration_number, ak.tax_registration_number, ak.rejection_reason AS kyc_rejection_reason,
            al.license_number, al.issuing_authority, al.expiry_date AS license_expiry, al.verification_status AS license_status
     FROM agents a
     JOIN users u ON u.id = a.user_id
     LEFT JOIN agent_profiles ap ON ap.agent_id = a.id
     LEFT JOIN agent_kyc ak ON ak.agent_id = a.id
     LEFT JOIN agent_licenses al ON al.agent_id = a.id
     WHERE a.id = ? LIMIT 1`,
    [user.agentId]
  );

  const subscription = await queryOne<RowDataPacket>(
    `SELECT s.*, p.name AS package_name, p.country_limit, p.lead_limit, p.application_limit,
            GREATEST(0, DATEDIFF(s.expires_at, NOW())) AS remaining_days
     FROM subscriptions s
     JOIN packages p ON p.id = s.package_id
     WHERE s.agent_id = ?
     ORDER BY s.id DESC LIMIT 1`,
    [user.agentId]
  );

  const stats = await queryOne<RowDataPacket>(
    `SELECT
      (SELECT COUNT(DISTINCT customer_id) FROM applications WHERE agent_id = ? AND deleted_at IS NULL) AS total_customers,
      (SELECT COUNT(*) FROM leads WHERE assigned_agent_id = ? AND status IN ('new','assigned') AND deleted_at IS NULL) AS new_leads,
      (SELECT COUNT(*) FROM leads WHERE assigned_agent_id = ? AND deleted_at IS NULL) AS total_leads,
      (SELECT COUNT(*) FROM leads WHERE assigned_agent_id = ? AND status = 'converted' AND deleted_at IS NULL) AS converted_leads,
      (SELECT COUNT(*) FROM applications WHERE agent_id = ? AND deleted_at IS NULL AND status NOT IN ('completed','cancelled','visa_approved','visa_rejected')) AS active_applications,
      (SELECT COUNT(*) FROM applications WHERE agent_id = ? AND deleted_at IS NULL AND status IN ('completed','visa_approved')) AS completed_applications,
      (SELECT COUNT(*) FROM applications WHERE agent_id = ? AND deleted_at IS NULL AND status IN ('submitted','payment_pending','documents_pending','under_review')) AS pending_applications,
      (SELECT COALESCE(SUM(net_earning), 0) FROM agent_earnings WHERE agent_id = ?) AS total_earnings,
      (SELECT COUNT(*) FROM appointments WHERE agent_id = ? AND status IN ('pending','confirmed') AND scheduled_start_utc > NOW()) AS upcoming_consultations`,
    [
      user.agentId,
      user.agentId,
      user.agentId,
      user.agentId,
      user.agentId,
      user.agentId,
      user.agentId,
      user.agentId,
      user.agentId,
    ]
  );

  const countries = await query<RowDataPacket[]>(
    `SELECT ac.country_id, c.name, c.slug, c.iso_code
     FROM agent_countries ac JOIN countries c ON c.id = ac.country_id
     WHERE ac.agent_id = ? AND ac.is_active = 1`,
    [user.agentId]
  );

  const services = await query<RowDataPacket[]>(
    `SELECT ags.*, c.name AS country_name, vc.name AS visa_category_name
     FROM agent_services ags
     JOIN countries c ON c.id = ags.country_id
     JOIN visa_categories vc ON vc.id = ags.visa_category_id
     WHERE ags.agent_id = ?`,
    [user.agentId]
  );

  const earnings = await query<RowDataPacket[]>(
    `SELECT ae.*, a.application_code
     FROM agent_earnings ae
     LEFT JOIN applications a ON a.id = ae.application_id
     WHERE ae.agent_id = ? ORDER BY ae.created_at DESC LIMIT 50`,
    [user.agentId]
  );

  const reviews = await query<RowDataPacket[]>(
    `SELECT r.*, u.full_name AS customer_name
     FROM reviews r
     JOIN customers c ON c.id = r.customer_id
     JOIN users u ON u.id = c.user_id
     WHERE r.agent_id = ? ORDER BY r.created_at DESC`,
    [user.agentId]
  );

  return NextResponse.json({
    agent,
    subscription,
    stats,
    countries,
    services,
    earnings,
    reviews,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.userType !== 'agent' || !user.agentId) {
    return NextResponse.json({ error: 'Agent account required' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || 'profile');

  if (action === 'profile') {
    await execute(
      `UPDATE agents SET company_name = COALESCE(?, company_name), consultation_fee = COALESCE(?, consultation_fee),
       years_experience = COALESCE(?, years_experience), is_available = COALESCE(?, is_available)
       WHERE id = ?`,
      [
        body.companyName || null,
        body.consultationFee !== undefined ? Number(body.consultationFee) : null,
        body.yearsExperience !== undefined ? Number(body.yearsExperience) : null,
        typeof body.isAvailable === 'boolean' ? (body.isAvailable ? 1 : 0) : null,
        user.agentId,
      ]
    );
    await execute(
      `UPDATE agent_profiles SET headline = COALESCE(?, headline), about = COALESCE(?, about),
       website_url = COALESCE(?, website_url), languages_spoken = COALESCE(?, languages_spoken)
       WHERE agent_id = ?`,
      [
        body.headline || null,
        body.about || null,
        body.websiteUrl || null,
        Array.isArray(body.languagesSpoken) ? JSON.stringify(body.languagesSpoken) : null,
        user.agentId,
      ]
    );
    return NextResponse.json({ message: 'Agent profile updated' });
  }

  if (action === 'countries') {
    const countryIds = Array.isArray(body.countryIds) ? body.countryIds.map(Number) : [];
    const sub = await queryOne<RowDataPacket>(
      `SELECT p.country_limit FROM subscriptions s JOIN packages p ON p.id = s.package_id
       WHERE s.agent_id = ? AND s.status IN ('active','trial','grace_period') ORDER BY s.id DESC LIMIT 1`,
      [user.agentId]
    );
    const limit = sub ? Number(sub.country_limit) : 5;
    if (limit > 0 && countryIds.length > limit) {
      return NextResponse.json(
        { error: `Your current subscription package permits up to ${limit} countries.` },
        { status: 403 }
      );
    }
    await execute('UPDATE agent_countries SET is_active = 0 WHERE agent_id = ?', [user.agentId]);
    for (const cid of countryIds) {
      await execute(
        `INSERT INTO agent_countries (agent_id, country_id, is_active) VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE is_active = 1`,
        [user.agentId, cid]
      );
    }
    return NextResponse.json({ message: 'Permitted countries updated' });
  }

  if (action === 'service_charge') {
    await execute(
      `INSERT INTO agent_services (agent_id, country_id, visa_category_id, consultancy_fee, estimated_support_days, is_active)
       VALUES (?, ?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE consultancy_fee = VALUES(consultancy_fee), estimated_support_days = VALUES(estimated_support_days), is_active = 1`,
      [
        user.agentId,
        Number(body.countryId),
        Number(body.visaCategoryId),
        Number(body.consultancyFee || 0),
        body.estimatedSupportDays ? String(body.estimatedSupportDays) : null,
      ]
    );
    return NextResponse.json({ message: 'Service charge saved' });
  }

  return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
}
