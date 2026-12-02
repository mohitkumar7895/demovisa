import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, queryOne } from '@/lib/db';
import { verifyRazorpayWebhookSignature } from '@/lib/services/razorpay';
import { settleVerifiedPayment } from '@/lib/services/finance';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') || '';

  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: 'RAZORPAY_WEBHOOK_SECRET not configured' },
      { status: 503 }
    );
  }

  const valid = verifyRazorpayWebhookSignature(rawBody, signature);
  if (!valid) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
  }

  const payload = JSON.parse(rawBody) as {
    event?: string;
    payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
  };
  const eventType = payload.event || 'unknown';
  const eventId =
    req.headers.get('x-razorpay-event-id') ||
    `${eventType}_${payload.payload?.payment?.entity?.id || Date.now()}`;

  // Idempotent duplicate webhook prevention via UNIQUE(gateway, event_id)
  try {
    await execute(
      `INSERT INTO payment_webhook_events (gateway, event_id, event_type, signature_valid, processed, payload_json)
       VALUES ('razorpay', ?, ?, 1, 0, ?)`,
      [eventId, eventType, rawBody]
    );
  } catch {
    // Duplicate webhook already recorded
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const entity = payload.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        const payment = await queryOne<RowDataPacket>(
          'SELECT id FROM payments WHERE gateway_order_id = ? LIMIT 1',
          [entity.order_id]
        );
        if (payment) {
          await settleVerifiedPayment({
            paymentId: Number(payment.id),
            gatewayPaymentId: entity.id,
            rawPayload: payload as unknown as Record<string, unknown>,
          });
        }
      }
    } else if (eventType === 'payment.failed') {
      const entity = payload.payload?.payment?.entity;
      if (entity?.order_id) {
        await execute(
          `UPDATE payments SET status = 'failed' WHERE gateway_order_id = ? AND status = 'pending'`,
          [entity.order_id]
        );
      }
    }

    await execute(
      `UPDATE payment_webhook_events SET processed = 1, processed_at = NOW() WHERE gateway = 'razorpay' AND event_id = ?`,
      [eventId]
    );
  } catch (err) {
    await execute(
      `UPDATE payment_webhook_events SET processing_error = ? WHERE gateway = 'razorpay' AND event_id = ?`,
      [err instanceof Error ? err.message : 'Processing error', eventId]
    );
  }

  return NextResponse.json({ received: true });
}
