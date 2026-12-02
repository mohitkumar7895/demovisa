import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, queryOne } from '@/lib/db';
import {
  createUserSession,
  generateAndStoreOtp,
  getRequestMeta,
  setSessionCookie,
  verifyPassword,
  verifyStoredOtp,
} from '@/lib/auth';
import { loginSchema } from '@/lib/validations';
import { checkRateLimit } from '@/lib/services/rate-limit';
import { dispatchNotification, isSmtpConfigured } from '@/lib/services/notifications';
import { logAudit } from '@/lib/services/audit';

export async function POST(req: NextRequest) {
  try {
    const meta = await getRequestMeta();
    const rl = checkRateLimit(`login:${meta.ipAddress}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Retry in ${rl.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid credentials format' }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const user = await queryOne<RowDataPacket>(
      `SELECT id, uuid, email, full_name, password_hash, user_type, status, mfa_enabled,
              failed_login_attempts, locked_until, deleted_at
       FROM users WHERE email = ? LIMIT 1`,
      [email]
    );

    if (!user || user.deleted_at) {
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      return NextResponse.json(
        { error: 'Account temporarily locked due to repeated failed attempts. Try again later.' },
        { status: 423 }
      );
    }

    if (user.status === 'suspended' || user.status === 'deactivated' || user.status === 'deleted') {
      return NextResponse.json(
        { error: 'Account is suspended or inactive. Contact support.' },
        { status: 403 }
      );
    }

    // Enforce portal isolation if explicitly logging in from customer/agent/admin login pages
    if (parsed.data.portal) {
      const expectedType =
        parsed.data.portal === 'admin' ? 'staff' : parsed.data.portal;
      if (user.user_type !== expectedType) {
        return NextResponse.json(
          { error: `This account must sign in via the ${user.user_type} login portal.` },
          { status: 403 }
        );
      }
    }

    const passwordValid = await verifyPassword(parsed.data.password, String(user.password_hash));
    if (!passwordValid) {
      const attempts = Number(user.failed_login_attempts || 0) + 1;
      const lockSql = attempts >= 5 ? 'DATE_ADD(NOW(), INTERVAL 15 MINUTE)' : 'NULL';
      await execute(
        `UPDATE users SET failed_login_attempts = ?, locked_until = ${lockSql} WHERE id = ?`,
        [attempts, user.id]
      );
      await logAudit({
        actorUserId: Number(user.id),
        action: 'auth.login_failed',
        entityType: 'user',
        entityId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
    }

    // Admin MFA check if enabled on staff account
    let mfaVerified = true;
    if (user.mfa_enabled) {
      if (!parsed.data.otp) {
        const otp = await generateAndStoreOtp({
          userId: Number(user.id),
          channel: isSmtpConfigured() ? 'email' : 'mfa',
          target: email,
          purpose: 'mfa',
          ttlMinutes: 10,
        });
        await dispatchNotification({
          userId: Number(user.id),
          eventKey: 'otp_verification',
          vars: { otp, name: String(user.full_name) },
        });
        return NextResponse.json(
          {
            mfaRequired: true,
            message: isSmtpConfigured()
              ? 'A 6-digit MFA verification code has been sent to your email.'
              : 'MFA required, but SMTP delivery is not configured on this server.',
          },
          { status: 202 }
        );
      }
      const otpCheck = await verifyStoredOtp({
        target: email,
        purpose: 'mfa',
        otp: parsed.data.otp,
      });
      if (!otpCheck.valid) {
        return NextResponse.json({ error: otpCheck.reason || 'Invalid MFA code' }, { status: 401 });
      }
      mfaVerified = true;
    }

    await execute(
      `UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW(), last_login_ip = ? WHERE id = ?`,
      [meta.ipAddress, user.id]
    );

    const session = await createUserSession(Number(user.id), {
      mfaVerified,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    await setSessionCookie(session.jwt, session.expiresAt);

    await logAudit({
      actorUserId: Number(user.id),
      action: 'auth.login_success',
      entityType: 'user',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const redirectTo =
      user.user_type === 'staff'
        ? '/admin'
        : user.user_type === 'agent'
        ? '/agent'
        : '/customer';

    return NextResponse.json({
      message: 'Signed in successfully.',
      userType: user.user_type,
      redirectTo,
    });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'ER_NO_SUCH_TABLE' || code === 'ER_BAD_DB_ERROR' || code === 'ECONNREFUSED') {
      return NextResponse.json(
        { error: 'Database schema is not initialized. Run npm run db:migrate && npm run db:seed && npm run db:create-admin.' },
        { status: 503 }
      );
    }
    console.error('Login error:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json({ error: 'Authentication service error' }, { status: 500 });
  }
}
