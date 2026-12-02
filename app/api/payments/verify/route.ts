import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { queryOne } from '@/lib/db';
import { getCurrentUser, getRequestMeta } from '@/lib/auth';
import { isRazorpayConfigured, verifyRazorpayPaymentSignature } from '@/lib/services/razorpay';
import { settleVerifiedPayment } from '@/lib/services/finance';
import { logAudit } from '@/lib/services/audit';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: 'Razorpay is not configured on this server', status: 'configuration_required' },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const orderId = String(body.razorpay_order_id || '');
  const paymentId = String(body.razorpay_payment_id || '');
  const signature = String(body.razorpay_signature || '');

  if (!orderId || !paymentId || !signature) {
    return NextResponse.json({ error: 'Missing Razorpay verification fields' }, { status: 400 });
  }

  const paymentRecord = await queryOne<RowDataPacket>(
    'SELECT * FROM payments WHERE gateway_order_id = ? AND user_id = ? LIMIT 1',
    [orderId, user.id]
  );
  if (!paymentRecord) {
    return NextResponse.json({ error: 'Payment order not found' }, { status: 404 });
  }

  const validSignature = verifyRazorpayPaymentSignature({ orderId, paymentId, signature });
  if (!validSignature) {
    return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 });
  }

  const settled = await settleVerifiedPayment({
    paymentId: Number(paymentRecord.id),
    gatewayPaymentId: paymentId,
    gatewaySignature: signature,
    rawPayload: body,
  });

  const meta = await getRequestMeta();
  await logAudit({
    actorUserId: user.id,
    action: 'payment.verified',
    entityType: 'payment',
    entityId: paymentRecord.id,
    details: { orderId, paymentId, alreadyPaid: settled.alreadyPaid },
    ipAddress: meta.ipAddress,
  });

  return NextResponse.json({
    verified: true,
    alreadyPaid: settled.alreadyPaid,
    invoiceNumber: settled.invoiceNumber,
    message: 'Payment verified and recorded.',
  });
}
