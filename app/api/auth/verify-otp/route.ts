import { NextRequest, NextResponse } from 'next/server';
import { execute } from '@/lib/db';
import { getRequestMeta, verifyStoredOtp } from '@/lib/auth';
import { otpVerifySchema } from '@/lib/validations';
import { checkRateLimit } from '@/lib/services/rate-limit';

export async function POST(req: NextRequest) {
  const meta = await getRequestMeta();
  const rl = checkRateLimit(`otp:${meta.ipAddress}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many OTP attempts.' }, { status: 429 });
  }

  const parsed = otpVerifySchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid OTP payload' }, { status: 400 });
  }

  const res = await verifyStoredOtp(parsed.data);
  if (!res.valid) {
    return NextResponse.json({ error: res.reason }, { status: 400 });
  }

  if (res.userId && parsed.data.purpose === 'registration') {
    await execute('UPDATE users SET email_verified_at = NOW() WHERE id = ?', [res.userId]);
  }
  if (res.userId && parsed.data.purpose === 'phone_verify') {
    await execute('UPDATE users SET phone_verified_at = NOW() WHERE id = ?', [res.userId]);
  }

  return NextResponse.json({ verified: true, message: 'Verification completed.' });
}
