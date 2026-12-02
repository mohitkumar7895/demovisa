import { NextResponse } from 'next/server';
import { checkDbHealth } from '@/lib/db';
import { isRazorpayConfigured } from '@/lib/services/razorpay';
import { isSmtpConfigured, isWhatsAppConfigured, isSmsConfigured } from '@/lib/services/notifications';
import { isS3Configured } from '@/lib/services/storage';
import { isPassportVerificationApiConfigured } from '@/lib/services/passport-verifier';

export async function GET() {
  const db = await checkDbHealth();
  return NextResponse.json(
    {
      ok: db.ok,
      database: db,
      integrations: {
        razorpay: isRazorpayConfigured() ? 'configured' : 'configuration_required',
        smtp: isSmtpConfigured() ? 'configured' : 'configuration_required',
        whatsapp: isWhatsAppConfigured() ? 'configured' : 'configuration_required',
        sms: isSmsConfigured() ? 'configured' : 'configuration_required',
        s3Storage: isS3Configured() ? 'configured' : 'local_private_fallback',
        passportVerificationApi: isPassportVerificationApiConfigured()
          ? 'configured'
          : 'configuration_required',
      },
      timestamp: new Date().toISOString(),
    },
    { status: db.ok ? 200 : 503 }
  );
}
