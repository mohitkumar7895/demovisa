import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { withTransaction, queryOne } from '@/lib/db';
import {
  createUserSession,
  generateAndStoreOtp,
  getRequestMeta,
  hashPassword,
  setSessionCookie,
} from '@/lib/auth';
import { agentRegisterSchema } from '@/lib/validations';
import { generateCode, slugify } from '@/lib/utils';
import { checkRateLimit } from '@/lib/services/rate-limit';
import { dispatchNotification } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';

export async function POST(req: NextRequest) {
  const meta = await getRequestMeta();
  const rl = checkRateLimit(`reg_agent:${meta.ipAddress}`, 8, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Please try again later.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = agentRegisterSchema.safeParse(body);
  if (!parsed.success) {
    const issueSummary = parsed.error.issues
      .map((i) => i.message)
      .slice(0, 3)
      .join(' • ');
    return NextResponse.json(
      {
        error: issueSummary || 'Validation failed',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const email = data.email.toLowerCase();

  const existing = await queryOne<RowDataPacket>('SELECT id FROM users WHERE email = ? LIMIT 1', [
    email,
  ]);
  if (existing) {
    return NextResponse.json({ error: 'Email is already registered.' }, { status: 409 });
  }

  const passwordHash = await hashPassword(data.password);
  const uuid = crypto.randomUUID();

  const created = await withTransaction(async (conn) => {
    const [userRes] = await conn.execute<ResultSetHeader>(
      `INSERT INTO users (uuid, email, phone_country_code, phone_number, password_hash, full_name, user_type, status)
       VALUES (?, ?, ?, ?, ?, ?, 'agent', 'active')`,
      [uuid, email, data.phoneCountryCode, data.phoneNumber, passwordHash, data.fullName]
    );
    const userId = userRes.insertId;

    const [roleRows] = await conn.execute<RowDataPacket[]>(
      "SELECT id FROM roles WHERE slug = 'agent' LIMIT 1"
    );
    if (roleRows.length > 0) {
      await conn.execute('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [
        userId,
        roleRows[0].id,
      ]);
    }

    const baseSlug = slugify(data.companyName) || 'immigration-partner';
    const uniqueSlug = `${baseSlug}-${userId}`;
    const [agentRes] = await conn.execute<ResultSetHeader>(
      `INSERT INTO agents (user_id, agent_code, company_name, slug, approval_status, is_verified, years_experience)
       VALUES (?, ?, ?, ?, 'kyc_pending', 0, ?)`,
      [userId, `AGT-TMP-${userId}`, data.companyName, uniqueSlug, data.yearsExperience]
    );
    const agentId = agentRes.insertId;
    const agentCode = generateCode('AGT', agentId, 6);

    await conn.execute('UPDATE agents SET agent_code = ? WHERE id = ?', [agentCode, agentId]);

    await conn.execute(
      `INSERT INTO agent_profiles (agent_id, website_url, business_address, country, state, city, languages_spoken)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        agentId,
        data.websiteUrl || null,
        data.businessAddress,
        data.country,
        data.state,
        data.city,
        JSON.stringify(['English']),
      ]
    );

    await conn.execute(
      `INSERT INTO agent_kyc (agent_id, business_registration_number, tax_registration_number, status, submitted_at)
       VALUES (?, ?, ?, 'pending', NOW())`,
      [agentId, data.businessRegistrationNumber, data.taxRegistrationNumber || null]
    );

    await conn.execute(
      `INSERT INTO agent_licenses (agent_id, license_number, issuing_authority, issuing_country, expiry_date, verification_status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [
        agentId,
        data.licenseNumber,
        data.issuingAuthority,
        data.country,
        data.licenseExpiryDate,
      ]
    );

    for (const countryId of data.countriesServed) {
      await conn.execute(
        'INSERT IGNORE INTO agent_countries (agent_id, country_id, is_active) VALUES (?, ?, 1)',
        [agentId, countryId]
      );
      for (const visaCategoryId of data.visaCategories) {
        await conn.execute(
          'INSERT IGNORE INTO agent_services (agent_id, country_id, visa_category_id, consultancy_fee, is_active) VALUES (?, ?, ?, 4999.00, 1)',
          [agentId, countryId, visaCategoryId]
        );
      }
    }

    await conn.execute(
      `INSERT INTO consent_records (user_id, consent_type, granted, ip_address)
       VALUES (?, 'terms_privacy', 1, ?)`,
      [userId, meta.ipAddress]
    );

    return { userId, agentId, agentCode };
  });

  const otp = await generateAndStoreOtp({
    userId: created.userId,
    channel: 'email',
    target: email,
    purpose: 'registration',
  });

  await dispatchNotification({
    userId: created.userId,
    eventKey: 'otp_verification',
    vars: { otp, name: data.fullName },
    actionUrl: '/agent/kyc',
  });

  await dispatchNotification({
    userId: created.userId,
    eventKey: 'agent_registered',
    vars: { name: data.fullName, code: created.agentCode },
    actionUrl: '/agent/kyc',
  });

  const session = await createUserSession(created.userId, {
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
  await setSessionCookie(session.jwt, session.expiresAt);

  await logAudit({
    actorUserId: created.userId,
    action: 'agent.registered',
    entityType: 'agent',
    entityId: created.agentId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return NextResponse.json(
    {
      message: 'Agent partner account registered. Please upload KYC documents to proceed.',
      agentCode: created.agentCode,
      redirectTo: '/agent?tab=kyc',
    },
    { status: 201 }
  );
}
