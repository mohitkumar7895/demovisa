import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { slugify } from '@/lib/utils';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const countryId = searchParams.get('countryId');
  const countrySlug = searchParams.get('countrySlug');

  if (countryId || countrySlug) {
    const rows = await query<RowDataPacket[]>(
      `SELECT cvs.*, vc.id AS category_id, vc.slug AS category_slug, vc.name AS category_name, vc.icon_name,
              vs.name AS service_name, vs.slug AS service_slug, vs.summary,
              c.name AS country_name, c.slug AS country_slug
       FROM country_visa_services cvs
       JOIN countries c ON c.id = cvs.country_id
       JOIN visa_categories vc ON vc.id = cvs.visa_category_id
       JOIN visa_services vs ON vs.id = cvs.visa_service_id
       WHERE ${countryId ? 'c.id = ?' : 'c.slug = ?'}
         AND cvs.is_active = 1 AND cvs.is_published = 1 AND vc.is_active = 1
       ORDER BY vc.display_order ASC`,
      [countryId ? Number(countryId) : countrySlug]
    );
    return NextResponse.json({ items: rows });
  }

  const categories = await query<RowDataPacket[]>(
    `SELECT vc.*,
            (SELECT COUNT(*) FROM country_visa_services cvs WHERE cvs.visa_category_id = vc.id AND cvs.is_active = 1 AND cvs.is_published = 1) AS country_count
     FROM visa_categories vc
     WHERE vc.is_active = 1
     ORDER BY vc.display_order ASC, vc.name ASC`
  );

  const services = await query<RowDataPacket[]>(
    `SELECT vs.*, vc.name AS category_name, vc.slug AS category_slug
     FROM visa_services vs
     JOIN visa_categories vc ON vc.id = vs.visa_category_id
     WHERE vs.is_active = 1
     ORDER BY vs.id ASC`
  );

  return NextResponse.json({ categories, services });
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission('visas.manage');
  if (auth.errorResponse) return auth.errorResponse;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const mode = String(body.mode || 'category');

  if (mode === 'country_service') {
    const countryId = Number(body.country_id);
    const visaServiceId = Number(body.visa_service_id);
    const visaCategoryId = Number(body.visa_category_id);
    if (!countryId || !visaServiceId || !visaCategoryId) {
      return NextResponse.json({ error: 'country_id, visa_service_id, and visa_category_id required' }, { status: 400 });
    }
    const res = await execute(
      `INSERT INTO country_visa_services (
        country_id, visa_service_id, visa_category_id,
        government_fee, government_fee_currency, government_fee_verified,
        company_service_fee, default_agent_fee, fee_currency,
        processing_time_text, processing_time_verified,
        eligibility_notes, required_docs_summary, is_active, is_published, reviewed_by, reviewed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, NOW())
      ON DUPLICATE KEY UPDATE
        government_fee = VALUES(government_fee),
        government_fee_verified = VALUES(government_fee_verified),
        company_service_fee = VALUES(company_service_fee),
        default_agent_fee = VALUES(default_agent_fee),
        processing_time_text = VALUES(processing_time_text),
        processing_time_verified = VALUES(processing_time_verified),
        is_published = VALUES(is_published),
        reviewed_by = VALUES(reviewed_by),
        reviewed_at = NOW()`,
      [
        countryId,
        visaServiceId,
        visaCategoryId,
        body.government_fee !== undefined && body.government_fee !== null && body.government_fee !== ''
          ? Number(body.government_fee)
          : null,
        String(body.government_fee_currency || 'USD'),
        body.government_fee_verified ? 1 : 0,
        Number(body.company_service_fee ?? 2499),
        Number(body.default_agent_fee ?? 4999),
        String(body.fee_currency || 'INR'),
        body.processing_time_text ? String(body.processing_time_text) : null,
        body.processing_time_verified ? 1 : 0,
        body.eligibility_notes ? String(body.eligibility_notes) : null,
        body.required_docs_summary ? String(body.required_docs_summary) : null,
        body.is_published ? 1 : 0,
        auth.user.id,
      ]
    );
    return NextResponse.json({ id: res.insertId, message: 'Country visa service saved' }, { status: 201 });
  }

  const name = String(body.name || '').trim();
  if (!name) return NextResponse.json({ error: 'Visa category name required' }, { status: 400 });
  const slug = slugify(String(body.slug || name));
  const res = await execute(
    `INSERT INTO visa_categories (slug, name, icon_name, short_description, description, display_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
    [
      slug,
      name,
      body.icon_name || 'Globe',
      body.short_description || null,
      body.description || null,
      Number(body.display_order || 99),
    ]
  );
  await execute(
    `INSERT IGNORE INTO visa_services (slug, visa_category_id, name, summary, is_active)
     VALUES (?, ?, ?, ?, 1)`,
    [`${slug}-standard`, res.insertId, `${name} Advisory & Filing`, body.short_description || null]
  );

  return NextResponse.json({ id: res.insertId, slug, message: 'Visa category created' }, { status: 201 });
}
