import { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { withTransaction, queryOne } from '@/lib/db';
import { generateCode } from '@/lib/utils';
import { dispatchNotification } from './notifications';

export async function getApplicationFeeBreakdown(params: {
  countryId: number;
  visaCategoryId: number;
  agentId?: number | null;
}) {
  const cvs = await queryOne<RowDataPacket>(
    `SELECT company_service_fee, default_agent_fee, government_fee, government_fee_currency,
            government_fee_verified, fee_currency
     FROM country_visa_services
     WHERE country_id = ? AND visa_category_id = ? AND is_active = 1
     LIMIT 1`,
    [params.countryId, params.visaCategoryId]
  );

  const defaultFeeRow = await queryOne<RowDataPacket>(
    "SELECT setting_value FROM settings WHERE setting_key = 'company_service_charge_default' LIMIT 1"
  );
  const taxRateRow = await queryOne<RowDataPacket>(
    "SELECT setting_value FROM settings WHERE setting_key = 'tax_rate_percent' LIMIT 1"
  );

  let agentConsultancyCharge = cvs ? Number(cvs.default_agent_fee) : 4999;
  if (params.agentId) {
    const agSvc = await queryOne<RowDataPacket>(
      `SELECT consultancy_fee FROM agent_services
       WHERE agent_id = ? AND country_id = ? AND visa_category_id = ? AND is_active = 1 LIMIT 1`,
      [params.agentId, params.countryId, params.visaCategoryId]
    );
    if (agSvc) {
      agentConsultancyCharge = Number(agSvc.consultancy_fee);
    } else {
      const ag = await queryOne<RowDataPacket>(
        'SELECT consultation_fee FROM agents WHERE id = ? LIMIT 1',
        [params.agentId]
      );
      if (ag && Number(ag.consultation_fee) > 0) {
        agentConsultancyCharge = Number(ag.consultation_fee);
      }
    }
  }

  const companyServiceCharge = cvs
    ? Number(cvs.company_service_fee)
    : Number(defaultFeeRow?.setting_value ?? 2499);
  const taxRatePercent = Number(taxRateRow?.setting_value ?? 18);
  const subtotal = Number((companyServiceCharge + agentConsultancyCharge).toFixed(2));
  const taxAmount = Number(((subtotal * taxRatePercent) / 100).toFixed(2));
  const totalPayable = Number((subtotal + taxAmount).toFixed(2));

  return {
    companyServiceCharge,
    agentConsultancyCharge,
    taxRatePercent,
    taxAmount,
    totalPayable,
    currency: cvs?.fee_currency ? String(cvs.fee_currency) : 'INR',
    governmentFeeInfo: cvs?.government_fee ? Number(cvs.government_fee) : null,
    governmentFeeCurrency: cvs?.government_fee_currency ? String(cvs.government_fee_currency) : 'USD',
    governmentFeeVerified: Boolean(cvs?.government_fee_verified),
  };
}

async function resolveCommissionAmount(
  conn: PoolConnection,
  grossAgentFee: number,
  agentId: number,
  countryId?: number | null,
  visaCategoryId?: number | null
): Promise<number> {
  const [rules] = await conn.execute<RowDataPacket[]>(
    `SELECT scope, commission_type, commission_value
     FROM commissions
     WHERE is_active = 1
       AND (
         (scope = 'agent' AND agent_id = ?)
         OR (scope = 'country' AND country_id = ?)
         OR (scope = 'visa' AND visa_category_id = ?)
         OR scope = 'global'
       )
     ORDER BY FIELD(scope, 'agent', 'country', 'visa', 'global') ASC
     LIMIT 1`,
    [agentId, countryId ?? 0, visaCategoryId ?? 0]
  );

  if (rules.length === 0) {
    return Number((grossAgentFee * 0.15).toFixed(2));
  }
  const rule = rules[0];
  if (rule.commission_type === 'fixed') {
    return Math.min(grossAgentFee, Number(rule.commission_value));
  }
  return Number(((grossAgentFee * Number(rule.commission_value)) / 100).toFixed(2));
}

/**
 * Settles a server-verified Razorpay payment inside an ACID transaction.
 * Idempotent: if already marked 'paid', exits cleanly without double-crediting.
 */
export async function settleVerifiedPayment(params: {
  paymentId: number;
  gatewayPaymentId: string;
  gatewaySignature?: string | null;
  rawPayload?: Record<string, unknown>;
}): Promise<{ alreadyPaid: boolean; invoiceNumber?: string }> {
  const result = await withTransaction(async (conn) => {
    const [payRows] = await conn.execute<RowDataPacket[]>(
      'SELECT * FROM payments WHERE id = ? FOR UPDATE',
      [params.paymentId]
    );
    if (payRows.length === 0) {
      throw new Error('Payment record not found');
    }
    const payment = payRows[0];
    if (payment.status === 'paid') {
      return { alreadyPaid: true, userId: Number(payment.user_id), payment };
    }

    await conn.execute(
      `UPDATE payments
       SET status = 'paid',
           gateway_payment_id = ?,
           gateway_signature = COALESCE(?, gateway_signature),
           reconciled = 1,
           paid_at = NOW()
       WHERE id = ?`,
      [params.gatewayPaymentId, params.gatewaySignature ?? null, payment.id]
    );

    await conn.execute(
      `INSERT INTO payment_transactions (payment_id, gateway_transaction_id, event_type, amount, currency, status, raw_payload)
       VALUES (?, ?, 'payment.captured', ?, ?, 'paid', ?)`,
      [
        payment.id,
        params.gatewayPaymentId,
        payment.total_amount,
        payment.currency,
        params.rawPayload ? JSON.stringify(params.rawPayload) : null,
      ]
    );

    const [userRows] = await conn.execute<RowDataPacket[]>(
      'SELECT full_name, email FROM users WHERE id = ? LIMIT 1',
      [payment.user_id]
    );
    const user = userRows[0];

    const invoiceNumber = generateCode('INV', Number(payment.id), 6);
    const [invRes] = await conn.execute<ResultSetHeader>(
      `INSERT IGNORE INTO invoices (invoice_number, payment_id, user_id, billing_name, billing_email, subtotal, tax_amount, discount_amount, total_amount, currency, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid')`,
      [
        invoiceNumber,
        payment.id,
        payment.user_id,
        user?.full_name || 'Customer',
        user?.email || '',
        payment.subtotal,
        payment.tax_amount,
        payment.discount_amount,
        payment.total_amount,
        payment.currency,
      ]
    );

    if (invRes.insertId > 0) {
      await conn.execute(
        `INSERT INTO invoice_items (invoice_id, description, quantity, unit_price, tax_amount, line_total)
         VALUES (?, ?, 1, ?, ?, ?)`,
        [
          invRes.insertId,
          `Border Platform Charge (${String(payment.charge_type).replace(/_/g, ' ')})`,
          payment.subtotal,
          payment.tax_amount,
          payment.total_amount,
        ]
      );
    }

    // Ledger entry for tax if > 0
    if (Number(payment.tax_amount) > 0) {
      await conn.execute(
        `INSERT INTO financial_ledger (entry_type, account_category, reference_type, reference_id, amount, currency, description)
         VALUES ('credit', 'tax_collected', 'payment', ?, ?, ?, ?)`,
        [payment.id, payment.tax_amount, payment.currency, `Tax collected on ${payment.payment_code}`]
      );
    }

    // Activate Agent Subscription if subscription payment
    if (payment.subscription_id) {
      const [subRows] = await conn.execute<RowDataPacket[]>(
        `SELECT s.*, p.duration_days, p.name AS package_name, p.is_featured_listing
         FROM subscriptions s JOIN packages p ON p.id = s.package_id
         WHERE s.id = ? FOR UPDATE`,
        [payment.subscription_id]
      );
      if (subRows.length > 0) {
        const sub = subRows[0];
        const durationDays = Number(sub.duration_days || 365);
        await conn.execute(
          `UPDATE subscriptions
           SET status = 'active',
               starts_at = NOW(),
               expires_at = DATE_ADD(NOW(), INTERVAL ? DAY),
               grace_ends_at = DATE_ADD(NOW(), INTERVAL ? + 7 DAY)
           WHERE id = ?`,
          [durationDays, durationDays, sub.id]
        );
        await conn.execute(
          `INSERT INTO subscription_history (subscription_id, agent_id, package_id, action, amount_paid, remarks)
           VALUES (?, ?, ?, 'activated', ?, ?)`,
          [sub.id, sub.agent_id, sub.package_id, payment.total_amount, `Activated via ${payment.payment_code}`]
        );
        await conn.execute(
          `UPDATE agents
           SET approval_status = CASE WHEN is_verified = 1 THEN 'active' ELSE approval_status END,
               is_featured = CASE WHEN ? = 1 THEN 1 ELSE is_featured END,
               featured_until = CASE WHEN ? = 1 THEN DATE_ADD(NOW(), INTERVAL ? DAY) ELSE featured_until END
           WHERE id = ?`,
          [sub.is_featured_listing, sub.is_featured_listing, durationDays, sub.agent_id]
        );
        await conn.execute(
          `INSERT INTO financial_ledger (entry_type, account_category, reference_type, reference_id, amount, currency, description)
           VALUES ('credit', 'subscription_revenue', 'subscription', ?, ?, ?, ?)`,
          [sub.id, payment.subtotal, payment.currency, `Agent subscription ${sub.package_name}`]
        );
      }
    }

    // Update Application payment_status & post commission/agent earnings
    if (payment.application_id) {
      const [appRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM applications WHERE id = ? FOR UPDATE',
        [payment.application_id]
      );
      if (appRows.length > 0) {
        const app = appRows[0];
        const nextStatus =
          app.status === 'draft' || app.status === 'payment_pending'
            ? app.agent_id
              ? 'agent_assigned'
              : 'submitted'
            : app.status;

        await conn.execute(
          `UPDATE applications SET payment_status = 'paid', status = ?, submitted_at = COALESCE(submitted_at, NOW()) WHERE id = ?`,
          [nextStatus, app.id]
        );
        await conn.execute(
          `INSERT INTO application_status_history (application_id, from_status, to_status, updated_by, remarks)
           VALUES (?, ?, ?, ?, ?)`,
          [app.id, app.status, nextStatus, payment.user_id, `Payment verified (${payment.payment_code})`]
        );

        await conn.execute(
          `INSERT INTO financial_ledger (entry_type, account_category, reference_type, reference_id, amount, currency, description)
           VALUES ('credit', 'company_service_revenue', 'application', ?, ?, ?, ?)`,
          [app.id, app.company_service_charge, payment.currency, `Company service fee for ${app.application_code}`]
        );

        if (app.agent_id && Number(app.agent_consultancy_charge) > 0) {
          const commission = await resolveCommissionAmount(
            conn,
            Number(app.agent_consultancy_charge),
            Number(app.agent_id),
            Number(app.country_id),
            Number(app.visa_category_id)
          );
          const netEarning = Number((Number(app.agent_consultancy_charge) - commission).toFixed(2));
          await conn.execute(
            `INSERT INTO agent_earnings (agent_id, payment_id, application_id, gross_amount, platform_commission, net_earning, currency, settlement_status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
            [
              app.agent_id,
              payment.id,
              app.id,
              app.agent_consultancy_charge,
              commission,
              netEarning,
              payment.currency,
            ]
          );
          await conn.execute(
            `INSERT INTO financial_ledger (entry_type, account_category, reference_type, reference_id, amount, currency, description)
             VALUES ('credit', 'agent_payable', 'application', ?, ?, ?, ?)`,
            [app.id, netEarning, payment.currency, `Net agent payable for ${app.application_code}`]
          );
        }
      }
    }

    if (payment.appointment_id) {
      await conn.execute(
        `UPDATE appointments SET payment_status = 'paid', status = 'confirmed' WHERE id = ?`,
        [payment.appointment_id]
      );
    }

    return {
      alreadyPaid: false,
      invoiceNumber,
      userId: Number(payment.user_id),
      payment,
    };
  });

  if (!result.alreadyPaid) {
    await dispatchNotification({
      userId: result.userId,
      eventKey: 'payment_confirmed',
      vars: {
        code: String(result.payment.payment_code),
        currency: String(result.payment.currency),
        amount: String(result.payment.total_amount),
      },
      actionUrl: result.payment.subscription_id ? '/agent/subscriptions' : '/customer/payments',
    });
  }

  return { alreadyPaid: result.alreadyPaid, invoiceNumber: result.invoiceNumber };
}
