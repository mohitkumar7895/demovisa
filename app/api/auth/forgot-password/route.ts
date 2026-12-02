import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, queryOne } from '@/lib/db';
import { getRequestMeta } from '@/lib/auth';
import { generateSecureToken, sha256Hex } from '@/lib/crypto';
import { passwordResetRequestSchema } from '@/lib/validations';
import { checkRateLimit } from '@/lib/services/rate-limit';
import { dispatchNotification, isSmtpConfigured } from '@/lib/services/notifications';

export async function POST(req: NextRequest) {
  const meta = await getRequestMeta();
  const rl = checkRateLimit(`pwreset:${meta.ipAddress}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many reset requests.' }, { status: 429 });
  }

  const parsed = passwordResetRequestSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase();
  const user = await queryOne<RowDataPacket>(
    'SELECT id, full_name FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1',
    [email]
  );

  if (user) {
    const rawToken = generateSecureToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await execute(
      'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [user.id, tokenHash, expiresAt]
    );

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const resetLink = `${appUrl}/reset-password?token=${rawToken}`;

    await dispatchNotification({
      userId: Number(user.id),
      eventKey: 'otp_verification',
      vars: {
        name: String(user.full_name),
        otp: 'Reset link sent',
        message: `Use this secure link within 1 hour to reset your password: ${resetLink}`,
      },
      actionUrl: '/login',
    });
  }

  return NextResponse.json({
    message: isSmtpConfigured()
      ? 'If an account matches this email, password reset instructions have been sent.'
      : 'Reset token recorded. SMTP email delivery requires SMTP configuration in environment settings.',
  });
}
