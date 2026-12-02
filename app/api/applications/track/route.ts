import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { query, queryOne } from '@/lib/db';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get('code')?.trim().toUpperCase();
  const email = searchParams.get('email')?.trim().toLowerCase();

  if (!code || !email) {
    return NextResponse.json(
      { error: 'Application ID and registered email are required' },
      { status: 400 }
    );
  }

  const app = await queryOne<RowDataPacket>(
    `SELECT a.id, a.application_code, a.status, a.payment_status, a.created_at, a.updated_at,
            c.name AS country_name, vc.name AS visa_category_name,
            ag.company_name AS agent_company
     FROM applications a
     JOIN customers cu ON cu.id = a.customer_id
     JOIN users u ON u.id = cu.user_id
     JOIN countries c ON c.id = a.country_id
     JOIN visa_categories vc ON vc.id = a.visa_category_id
     LEFT JOIN agents ag ON ag.id = a.agent_id
     WHERE a.application_code = ? AND u.email = ? AND a.deleted_at IS NULL
     LIMIT 1`,
    [code, email]
  );

  if (!app) {
    return NextResponse.json(
      { error: 'No matching application found for those credentials' },
      { status: 404 }
    );
  }

  const history = await query<RowDataPacket[]>(
    `SELECT to_status, remarks, created_at
     FROM application_status_history
     WHERE application_id = ?
     ORDER BY created_at ASC`,
    [app.id]
  );

  return NextResponse.json({
    application: {
      applicationCode: app.application_code,
      status: app.status,
      paymentStatus: app.payment_status,
      countryName: app.country_name,
      visaCategoryName: app.visa_category_name,
      agentCompany: app.agent_company,
      createdAt: app.created_at,
      updatedAt: app.updated_at,
    },
    history,
  });
}
