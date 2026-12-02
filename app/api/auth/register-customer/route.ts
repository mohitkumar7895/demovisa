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
import { customerRegisterSchema } from '@/lib/validations';
import { generateCode } from '@/lib/utils';
import { checkRateLimit } from '@/lib/services/rate-limit';
import { dispatchNotification } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';

export async function POST(req: NextRequest) {
  const meta = await getRequestMeta();
  const rl = checkRateLimit(`reg_cust:${meta.ipAddress}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Try again later.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = customerRegisterSchema.safeParse(body);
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

  const existing = await queryOne<RowDataPacket>(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  if (existing) {
    return NextResponse.json(
      { error: 'An account with this email already exists.' },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(data.password);
  const uuid = crypto.randomUUID();

  const created = await withTransaction(async (conn) => {
    const [userRes] = await conn.execute<ResultSetHeader>(
      `INSERT INTO users (uuid, email, phone_country_code, phone_number, password_hash, full_name, user_type, status)
       VALUES (?, ?, ?, ?, ?, ?, 'customer', 'active')`,
      [uuid, email, data.phoneCountryCode, data.phoneNumber, passwordHash, data.fullName]
    );
    const userId = userRes.insertId;

    const [roleRows] = await conn.execute<RowDataPacket[]>(
      "SELECT id FROM roles WHERE slug = 'customer' LIMIT 1"
    );
    if (roleRows.length > 0) {
      await conn.execute('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [
        userId,
        roleRows[0].id,
      ]);
    }

    const tempCode = `CUS-TMP-${userId}`;
    const [custRes] = await conn.execute<ResultSetHeader>(
      `INSERT INTO customers (user_id, customer_code, nationality, current_country, state, city, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`,
      [userId, tempCode, data.nationality, data.currentCountry, data.state, data.city]
    );
    const customerId = custRes.insertId;
    const customerCode = generateCode('CUS', customerId, 6);

    await conn.execute('UPDATE customers SET customer_code = ? WHERE id = ?', [
      customerCode,
      customerId,
    ]);
    await conn.execute('INSERT INTO customer_profiles (customer_id) VALUES (?)', [customerId]);

    await conn.execute(
      `INSERT INTO consent_records (user_id, consent_type, granted, ip_address)
       VALUES (?, 'terms_privacy', 1, ?), (?, 'data_processing', 1, ?)`,
      [userId, meta.ipAddress, userId, meta.ipAddress]
    );
    if (data.marketingConsent) {
      await conn.execute(
        `INSERT INTO consent_records (user_id, consent_type, granted, ip_address)
         VALUES (?, 'marketing_email', 1, ?)`,
        [userId, meta.ipAddress]
      );
    }

    return { userId, customerId, customerCode };
  });

  const otp = await generateAndStoreOtp({
    userId: created.userId,
    channel: 'email',
    target: email,
    purpose: 'registration',
  });

  const notifOtp = await dispatchNotification({
    userId: created.userId,
    eventKey: 'otp_verification',
    vars: { otp, name: data.fullName },
    actionUrl: '/customer/profile',
  });

  await dispatchNotification({
    userId: created.userId,
    eventKey: 'customer_registered',
    vars: { name: data.fullName, code: created.customerCode },
    actionUrl: '/customer',
  });

  const session = await createUserSession(created.userId, {
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });
  await setSessionCookie(session.jwt, session.expiresAt);

  await logAudit({
    actorUserId: created.userId,
    action: 'customer.registered',
    entityType: 'customer',
    entityId: created.customerId,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return NextResponse.json(
    {
      message: 'Customer account created successfully.',
      customerCode: created.customerCode,
      verificationDelivery: notifOtp.email,
      redirectTo: '/customer',
    },
    { status: 201 }
  );
}
