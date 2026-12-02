import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, queryOne } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { generateCode } from '@/lib/utils';
import { getRazorpayClient, isRazorpayConfigured } from '@/lib/services/razorpay';

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      {
        error: 'Payment gateway is not configured on this server.',
        status: 'configuration_required',
        requiredEnv: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'],
      },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const targetType = String(body.targetType || '');

  let subtotal = 0;
  let taxAmount = 0;
  let discountAmount = 0;
  let totalAmount = 0;
  let currency = 'INR';
  let chargeType:
    | 'visa_application'
    | 'agent_subscription'
    | 'appointment' = 'visa_application';
  let applicationId: number | null = null;
  let subscriptionId: number | null = null;
  let appointmentId: number | null = null;
  const customerId: number | null = user.customerId;
  let agentId: number | null = user.agentId;

  if (targetType === 'application') {
    applicationId = Number(body.targetId);
    const app = await queryOne<RowDataPacket>(
      'SELECT * FROM applications WHERE id = ? AND customer_id = ? LIMIT 1',
      [applicationId, user.customerId]
    );
    if (!app) return NextResponse.json({ error: 'Application not found' }, { status: 404 });
    if (app.payment_status === 'paid') {
      return NextResponse.json({ error: 'Application is already paid' }, { status: 409 });
    }
    subtotal = Number((Number(app.company_service_charge) + Number(app.agent_consultancy_charge)).toFixed(2));
    taxAmount = Number(app.tax_amount);
    discountAmount = Number(app.discount_amount);
    totalAmount = Number(app.total_payable);
    currency = String(app.currency || 'INR');
    agentId = app.agent_id ? Number(app.agent_id) : null;
    chargeType = 'visa_application';
  } else if (targetType === 'subscription') {
    subscriptionId = Number(body.targetId);
    const sub = await queryOne<RowDataPacket>(
      `SELECT s.*, p.price, p.discount_percent, p.tax_percent, p.currency
       FROM subscriptions s JOIN packages p ON p.id = s.package_id
       WHERE s.id = ? AND s.agent_id = ? LIMIT 1`,
      [subscriptionId, user.agentId]
    );
    if (!sub) return NextResponse.json({ error: 'Subscription not found' }, { status: 404 });
    const base = Number(sub.price);
    discountAmount = Number(((base * Number(sub.discount_percent || 0)) / 100).toFixed(2));
    subtotal = Number((base - discountAmount).toFixed(2));
    taxAmount = Number(((subtotal * Number(sub.tax_percent || 18)) / 100).toFixed(2));
    totalAmount = Number((subtotal + taxAmount).toFixed(2));
    currency = String(sub.currency || 'INR');
    chargeType = 'agent_subscription';
  } else if (targetType === 'appointment') {
    appointmentId = Number(body.targetId);
    const appt = await queryOne<RowDataPacket>(
      'SELECT * FROM appointments WHERE id = ? AND customer_id = ? LIMIT 1',
      [appointmentId, user.customerId]
    );
    if (!appt) return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    subtotal = Number(appt.consultation_fee);
    taxAmount = Number((subtotal * 0.18).toFixed(2));
    totalAmount = Number((subtotal + taxAmount).toFixed(2));
    agentId = Number(appt.agent_id);
    chargeType = 'appointment';
  } else {
    return NextResponse.json({ error: 'Unsupported payment targetType' }, { status: 400 });
  }

  if (totalAmount <= 0) {
    return NextResponse.json({ error: 'Payable amount must be greater than zero' }, { status: 400 });
  }

  const client = getRazorpayClient()!;
  const paymentCodeTemp = `PAY-TMP-${Date.now()}`;

  const order = await client.orders.create({
    amount: Math.round(totalAmount * 100),
    currency,
    receipt: `border_${targetType}_${body.targetId}`,
    notes: {
      userId: String(user.id),
      targetType,
      targetId: String(body.targetId),
    },
  });

  const payRes = await execute(
    `INSERT INTO payments (
      payment_code, user_id, customer_id, agent_id, application_id, subscription_id, appointment_id,
      charge_type, subtotal, tax_amount, discount_amount, total_amount, currency,
      gateway, gateway_order_id, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'razorpay', ?, 'pending')`,
    [
      paymentCodeTemp,
      user.id,
      customerId,
      agentId,
      applicationId,
      subscriptionId,
      appointmentId,
      chargeType,
      subtotal,
      taxAmount,
      discountAmount,
      totalAmount,
      currency,
      order.id,
    ]
  );

  const paymentCode = generateCode('PAY', payRes.insertId, 6);
  await execute('UPDATE payments SET payment_code = ? WHERE id = ?', [paymentCode, payRes.insertId]);

  return NextResponse.json({
    paymentId: payRes.insertId,
    paymentCode,
    orderId: order.id,
    amount: order.amount,
    currency: order.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
  });
}
