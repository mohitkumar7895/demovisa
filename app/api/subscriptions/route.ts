import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query, queryOne } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { hasPermission } from '@/lib/permissions';

export async function GET() {
  const user = await getCurrentUser();
  const packages = await query<RowDataPacket[]>(
    `SELECT p.*, GROUP_CONCAT(pf.feature_label ORDER BY pf.display_order ASC SEPARATOR '||') AS features_concat
     FROM packages p
     LEFT JOIN package_features pf ON pf.package_id = p.id AND pf.is_included = 1
     WHERE p.is_active = 1
     GROUP BY p.id
     ORDER BY p.display_order ASC`
  );

  if (!user) {
    return NextResponse.json({ packages });
  }

  if (user.userType === 'agent' && user.agentId) {
    const current = await queryOne<RowDataPacket>(
      `SELECT s.*, p.name AS package_name, p.slug AS package_slug, p.country_limit,
              p.lead_limit, p.application_limit, p.is_featured_listing, p.is_priority_listing,
              GREATEST(0, DATEDIFF(s.expires_at, NOW())) AS remaining_days
       FROM subscriptions s
       JOIN packages p ON p.id = s.package_id
       WHERE s.agent_id = ?
       ORDER BY s.id DESC LIMIT 1`,
      [user.agentId]
    );
    const history = await query<RowDataPacket[]>(
      `SELECT sh.*, p.name AS package_name
       FROM subscription_history sh
       JOIN packages p ON p.id = sh.package_id
       WHERE sh.agent_id = ?
       ORDER BY sh.created_at DESC`,
      [user.agentId]
    );
    return NextResponse.json({ packages, currentSubscription: current, history });
  }

  if (hasPermission(user, 'subscriptions.manage')) {
    const subscriptions = await query<RowDataPacket[]>(
      `SELECT s.*, a.company_name, a.agent_code, p.name AS package_name,
              GREATEST(0, DATEDIFF(s.expires_at, NOW())) AS remaining_days
       FROM subscriptions s
       JOIN agents a ON a.id = s.agent_id
       JOIN packages p ON p.id = s.package_id
       ORDER BY s.created_at DESC LIMIT 200`
    );
    return NextResponse.json({ packages, subscriptions });
  }

  return NextResponse.json({ packages });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Authentication required' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  // Admin creating/updating a package
  if (hasPermission(user, 'packages.manage') && body.adminAction === 'save_package') {
    const name = String(body.name || '').trim();
    const slug = String(body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
    if (!name || body.price === undefined) {
      return NextResponse.json({ error: 'Package name and price required' }, { status: 400 });
    }
    if (body.id) {
      await execute(
        `UPDATE packages SET
          name = ?, tagline = ?, price = ?, discount_percent = ?, tax_percent = ?,
          duration_days = ?, country_limit = ?, lead_limit = ?, application_limit = ?,
          is_featured_listing = ?, is_priority_listing = ?, messaging_enabled = ?,
          analytics_enabled = ?, trial_days = ?, grace_period_days = ?, is_active = ?
         WHERE id = ?`,
        [
          name,
          body.tagline || null,
          Number(body.price),
          Number(body.discount_percent || 0),
          Number(body.tax_percent || 18),
          Number(body.duration_days || 365),
          Number(body.country_limit || 0),
          Number(body.lead_limit || 0),
          Number(body.application_limit || 0),
          body.is_featured_listing ? 1 : 0,
          body.is_priority_listing ? 1 : 0,
          body.messaging_enabled !== false ? 1 : 0,
          body.analytics_enabled ? 1 : 0,
          Number(body.trial_days || 0),
          Number(body.grace_period_days || 7),
          body.is_active !== false ? 1 : 0,
          Number(body.id),
        ]
      );
      return NextResponse.json({ message: 'Package updated' });
    }

    const res = await execute(
      `INSERT INTO packages (
        slug, name, tagline, price, discount_percent, tax_percent, duration_days,
        country_limit, lead_limit, application_limit, is_featured_listing, is_priority_listing,
        messaging_enabled, analytics_enabled, trial_days, grace_period_days, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        slug,
        name,
        body.tagline || null,
        Number(body.price),
        Number(body.discount_percent || 0),
        Number(body.tax_percent || 18),
        Number(body.duration_days || 365),
        Number(body.country_limit || 5),
        Number(body.lead_limit || 25),
        Number(body.application_limit || 25),
        body.is_featured_listing ? 1 : 0,
        body.is_priority_listing ? 1 : 0,
        body.messaging_enabled !== false ? 1 : 0,
        body.analytics_enabled ? 1 : 0,
        Number(body.trial_days || 0),
        Number(body.grace_period_days || 7),
      ]
    );
    return NextResponse.json({ id: res.insertId, message: 'Package created' }, { status: 201 });
  }

  // Agent initiating a package subscription purchase (activated ONLY upon verified payment)
  if (user.userType !== 'agent' || !user.agentId) {
    return NextResponse.json({ error: 'Agent account required' }, { status: 403 });
  }

  const packageId = Number(body.packageId);
  if (!packageId) return NextResponse.json({ error: 'packageId required' }, { status: 400 });

  const agent = await queryOne<RowDataPacket>('SELECT * FROM agents WHERE id = ? LIMIT 1', [
    user.agentId,
  ]);
  if (!agent || !agent.is_verified) {
    return NextResponse.json(
      { error: 'Your KYC and consultant license must be verified before purchasing a subscription.' },
      { status: 403 }
    );
  }

  const pkg = await queryOne<RowDataPacket>(
    'SELECT * FROM packages WHERE id = ? AND is_active = 1 LIMIT 1',
    [packageId]
  );
  if (!pkg) return NextResponse.json({ error: 'Package not found' }, { status: 404 });

  const subRes = await execute(
    `INSERT INTO subscriptions (agent_id, package_id, status, auto_renew)
     VALUES (?, ?, 'pending_payment', ?)`,
    [user.agentId, packageId, body.autoRenew ? 1 : 0]
  );

  await execute(
    `INSERT INTO subscription_history (subscription_id, agent_id, package_id, action, amount_paid, remarks)
     VALUES (?, ?, ?, 'created', 0.00, 'Pending Razorpay payment verification')`,
    [subRes.insertId, user.agentId, packageId]
  );

  return NextResponse.json(
    {
      subscriptionId: subRes.insertId,
      packageName: pkg.name,
      message: 'Subscription order prepared. Proceed to payment verification.',
    },
    { status: 201 }
  );
}
