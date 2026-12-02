import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies, headers } from 'next/headers';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne } from './db';
import { sha256Hex, generateSecureToken } from './crypto';

export const SESSION_COOKIE_NAME = 'border_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: number;
  uuid: string;
  email: string;
  fullName: string;
  userType: 'staff' | 'agent' | 'customer';
  status: string;
  roles: string[];
  permissions: string[];
  customerId: number | null;
  agentId: number | null;
  sessionId: number;
  mfaVerified: boolean;
}

function getAuthSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('AUTH_SECRET must be configured (min 32 characters) in production.');
    }
    return new TextEncoder().encode('border-local-dev-auth-secret-change-in-production');
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createUserSession(
  userId: number,
  options: { mfaVerified?: boolean; userAgent?: string | null; ipAddress?: string | null } = {}
): Promise<{ jwt: string; expiresAt: Date }> {
  const rawToken = generateSecureToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);

  await execute(
    `INSERT INTO sessions (user_id, token_hash, user_agent, ip_address, mfa_verified, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      userId,
      tokenHash,
      options.userAgent?.slice(0, 490) ?? null,
      options.ipAddress?.slice(0, 45) ?? null,
      options.mfaVerified ? 1 : 0,
      expiresAt,
    ]
  );

  const jwt = await new SignJWT({ uid: userId, sid: rawToken })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getAuthSecret());

  return { jwt, expiresAt };
}

export async function setSessionCookie(jwt: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  const isHttps = Boolean(process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://'));
  cookieStore.set(SESSION_COOKIE_NAME, jwt, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && isHttps,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, getAuthSecret());
      if (typeof payload.sid === 'string') {
        await execute('UPDATE sessions SET revoked_at = NOW() WHERE token_hash = ?', [
          sha256Hex(payload.sid),
        ]);
      }
    } catch {
      // ignore invalid token during logout
    }
  }
  await clearSessionCookie();
}

export async function revokeAllUserSessions(userId: number): Promise<void> {
  await execute('UPDATE sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL', [
    userId,
  ]);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    const userId = Number(payload.uid);
    const rawSid = payload.sid;
    if (!userId || typeof rawSid !== 'string') return null;

    const tokenHash = sha256Hex(rawSid);
    const session = await queryOne<RowDataPacket>(
      `SELECT s.id AS session_id, s.mfa_verified,
              u.id, u.uuid, u.email, u.full_name, u.user_type, u.status, u.deleted_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
         AND s.user_id = ?
         AND s.revoked_at IS NULL
         AND s.expires_at > NOW()
         AND u.deleted_at IS NULL
       LIMIT 1`,
      [tokenHash, userId]
    );

    if (!session || session.status === 'suspended' || session.status === 'deactivated' || session.status === 'deleted') {
      return null;
    }

    const roleRows = await query<RowDataPacket[]>(
      `SELECT r.slug
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = ? AND r.is_active = 1`,
      [userId]
    );
    const roles = roleRows.map((r) => String(r.slug));

    const permRows = await query<RowDataPacket[]>(
      `SELECT DISTINCT p.code
       FROM user_roles ur
       JOIN role_permissions rp ON rp.role_id = ur.role_id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE ur.user_id = ?`,
      [userId]
    );
    const permissions = permRows.map((p) => String(p.code));

    const customer =
      session.user_type === 'customer'
        ? await queryOne<RowDataPacket>('SELECT id FROM customers WHERE user_id = ? LIMIT 1', [userId])
        : null;
    const agent =
      session.user_type === 'agent'
        ? await queryOne<RowDataPacket>('SELECT id FROM agents WHERE user_id = ? LIMIT 1', [userId])
        : null;

    // Update last_active_at lazily
    await execute('UPDATE sessions SET last_active_at = NOW() WHERE id = ?', [session.session_id]);

    return {
      id: Number(session.id),
      uuid: String(session.uuid),
      email: String(session.email),
      fullName: String(session.full_name),
      userType: session.user_type as 'staff' | 'agent' | 'customer',
      status: String(session.status),
      roles,
      permissions,
      customerId: customer ? Number(customer.id) : null,
      agentId: agent ? Number(agent.id) : null,
      sessionId: Number(session.session_id),
      mfaVerified: Boolean(session.mfa_verified),
    };
  } catch {
    return null;
  }
}

export async function getRequestMeta(): Promise<{ ipAddress: string; userAgent: string }> {
  const hdrs = await headers();
  const forwarded = hdrs.get('x-forwarded-for');
  const ipAddress = forwarded ? forwarded.split(',')[0].trim() : hdrs.get('x-real-ip') || '127.0.0.1';
  const userAgent = hdrs.get('user-agent') || 'unknown';
  return { ipAddress, userAgent };
}

export async function generateAndStoreOtp(params: {
  userId?: number | null;
  channel: 'email' | 'sms' | 'whatsapp' | 'mfa';
  target: string;
  purpose: 'registration' | 'login' | 'password_reset' | 'phone_verify' | 'mfa';
  ttlMinutes?: number;
}): Promise<string> {
  const otp = String(crypto.randomInt(100000, 999999));
  const otpHash = sha256Hex(otp);
  const expiresAt = new Date(Date.now() + (params.ttlMinutes ?? 10) * 60 * 1000);

  await execute(
    `INSERT INTO otp_verifications (user_id, channel, target, purpose, otp_hash, max_attempts, expires_at)
     VALUES (?, ?, ?, ?, ?, 5, ?)`,
    [params.userId ?? null, params.channel, params.target, params.purpose, otpHash, expiresAt]
  );

  return otp;
}

export async function verifyStoredOtp(params: {
  target: string;
  purpose: 'registration' | 'login' | 'password_reset' | 'phone_verify' | 'mfa';
  otp: string;
}): Promise<{ valid: boolean; reason?: string; userId?: number | null }> {
  const record = await queryOne<RowDataPacket>(
    `SELECT * FROM otp_verifications
     WHERE target = ? AND purpose = ? AND verified_at IS NULL
     ORDER BY id DESC LIMIT 1`,
    [params.target, params.purpose]
  );

  if (!record) {
    return { valid: false, reason: 'No active verification code found.' };
  }
  if (new Date(record.expires_at).getTime() < Date.now()) {
    return { valid: false, reason: 'Verification code has expired.' };
  }
  if (Number(record.attempts) >= Number(record.max_attempts)) {
    return { valid: false, reason: 'Maximum verification attempts exceeded.' };
  }

  const matches = sha256Hex(params.otp.trim()) === String(record.otp_hash);
  if (!matches) {
    await execute('UPDATE otp_verifications SET attempts = attempts + 1 WHERE id = ?', [record.id]);
    return { valid: false, reason: 'Invalid verification code.' };
  }

  await execute('UPDATE otp_verifications SET verified_at = NOW() WHERE id = ?', [record.id]);
  return { valid: true, userId: record.user_id ? Number(record.user_id) : null };
}
