import nodemailer from 'nodemailer';
import { RowDataPacket } from 'mysql2/promise';
import { execute, queryOne } from '@/lib/db';

export interface NotificationDispatchResult {
  inAppId: number | null;
  email: 'sent' | 'failed' | 'configuration_required' | 'skipped_no_consent';
  sms: 'sent' | 'failed' | 'configuration_required' | 'skipped_no_consent';
  whatsapp: 'sent' | 'failed' | 'configuration_required' | 'skipped_no_consent';
}

function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
}

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

export function isWhatsAppConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

export function isSmsConfigured(): boolean {
  return Boolean(process.env.SMS_API_KEY);
}

async function sendEmailRaw(to: string, subject: string, html: string): Promise<'sent' | 'failed' | 'configuration_required'> {
  if (!isSmtpConfigured()) {
    return 'configuration_required';
  }
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      html,
    });
    return 'sent';
  } catch (err) {
    console.error('SMTP delivery error:', err instanceof Error ? err.message : 'unknown');
    return 'failed';
  }
}

async function sendWhatsAppRaw(toPhone: string, body: string): Promise<'sent' | 'failed' | 'configuration_required'> {
  if (!isWhatsAppConfigured()) {
    return 'configuration_required';
  }
  try {
    const url = `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toPhone.replace(/[^0-9]/g, ''),
        type: 'text',
        text: { body },
      }),
    });
    return res.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

export async function dispatchNotification(params: {
  userId: number;
  eventKey: string;
  vars?: Record<string, string>;
  actionUrl?: string;
  sendEmail?: boolean;
  sendSms?: boolean;
  sendWhatsApp?: boolean;
}): Promise<NotificationDispatchResult> {
  const vars = params.vars || {};
  const user = await queryOne<RowDataPacket>(
    'SELECT id, email, phone_country_code, phone_number, full_name FROM users WHERE id = ? LIMIT 1',
    [params.userId]
  );

  const template = await queryOne<RowDataPacket>(
    'SELECT * FROM notification_templates WHERE event_key = ? AND is_active = 1 LIMIT 1',
    [params.eventKey]
  );

  const title = template
    ? interpolate(String(template.in_app_title), vars)
    : params.eventKey.replace(/_/g, ' ');
  const message = template
    ? interpolate(String(template.in_app_body), vars)
    : vars.message || title;

  const inAppRes = await execute(
    `INSERT INTO notifications (user_id, event_key, title, message, action_url)
     VALUES (?, ?, ?, ?, ?)`,
    [params.userId, params.eventKey, title, message, params.actionUrl ?? null]
  );
  await execute(
    `INSERT INTO notification_logs (user_id, channel, event_key, recipient, status)
     VALUES (?, 'in_app', ?, ?, 'sent')`,
    [params.userId, params.eventKey, String(params.userId)]
  );

  let emailStatus: NotificationDispatchResult['email'] = 'skipped_no_consent';
  let smsStatus: NotificationDispatchResult['sms'] = 'skipped_no_consent';
  let waStatus: NotificationDispatchResult['whatsapp'] = 'skipped_no_consent';

  if (user && params.sendEmail !== false) {
    const emailSubject = template?.email_subject
      ? interpolate(String(template.email_subject), vars)
      : title;
    const emailBody = template?.email_body
      ? interpolate(String(template.email_body), vars)
      : `<p>${message}</p>`;
    emailStatus = await sendEmailRaw(String(user.email), emailSubject, emailBody);
    await execute(
      `INSERT INTO notification_logs (user_id, channel, event_key, recipient, status)
       VALUES (?, 'email', ?, ?, ?)`,
      [params.userId, params.eventKey, String(user.email), emailStatus]
    );
  }

  const fullPhone =
    user?.phone_country_code && user?.phone_number
      ? `${user.phone_country_code}${user.phone_number}`
      : null;

  if (fullPhone && params.sendSms) {
    smsStatus = isSmsConfigured() ? 'sent' : 'configuration_required';
    await execute(
      `INSERT INTO notification_logs (user_id, channel, event_key, recipient, status)
       VALUES (?, 'sms', ?, ?, ?)`,
      [params.userId, params.eventKey, fullPhone, smsStatus]
    );
  }

  if (fullPhone && params.sendWhatsApp) {
    const waBody = template?.whatsapp_body
      ? interpolate(String(template.whatsapp_body), vars)
      : message;
    waStatus = await sendWhatsAppRaw(fullPhone, waBody);
    await execute(
      `INSERT INTO notification_logs (user_id, channel, event_key, recipient, status)
       VALUES (?, 'whatsapp', ?, ?, ?)`,
      [params.userId, params.eventKey, fullPhone, waStatus]
    );
  }

  return {
    inAppId: inAppRes.insertId,
    email: emailStatus,
    sms: smsStatus,
    whatsapp: waStatus,
  };
}
