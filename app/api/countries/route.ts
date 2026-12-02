import { NextRequest, NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '@/lib/db';
import { getCountriesCatalog } from '@/lib/repositories/public-catalog';
import { requirePermission } from '@/lib/permissions';
import { slugify } from '@/lib/utils';
import { logAudit } from '@/lib/services/audit';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const adminView = searchParams.get('admin') === '1';

  if (adminView) {
    const auth = await requirePermission('countries.manage');
    if (auth.errorResponse) return auth.errorResponse;
    const rows = await query<RowDataPacket[]>(
      'SELECT * FROM countries ORDER BY display_order ASC, name ASC'
    );
    return NextResponse.json({ items: rows, total: rows.length });
  }

  const data = await getCountriesCatalog({
    search: searchParams.get('search') || undefined,
    continent: searchParams.get('continent') || undefined,
    destinationType: searchParams.get('filter') || undefined,
    page: Number(searchParams.get('page') || 1),
    limit: Number(searchParams.get('limit') || 24),
  });

  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const auth = await requirePermission('countries.manage');
  if (auth.errorResponse) return auth.errorResponse;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = String(body.name || '').trim();
  const isoCode = String(body.iso_code || '').trim().toUpperCase();
  const continent = String(body.continent || '').trim();

  if (!name || isoCode.length !== 2 || !continent) {
    return NextResponse.json(
      { error: 'Country name, 2-letter ISO code, and continent are required' },
      { status: 400 }
    );
  }

  const slug = slugify(String(body.slug || name));
  const res = await execute(
    `INSERT INTO countries (
      iso_code, iso3_code, slug, name, continent, capital, currency_code, currency_name,
      official_language, official_gov_url, short_description, immigration_overview,
      is_popular, is_study_destination, is_work_destination, is_business_destination,
      display_order, is_active, is_published, info_verified_by, info_last_updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
    [
      isoCode,
      body.iso3_code ? String(body.iso3_code).toUpperCase() : null,
      slug,
      name,
      continent,
      body.capital || null,
      body.currency_code || null,
      body.currency_name || null,
      body.official_language || null,
      body.official_gov_url || null,
      body.short_description || null,
      body.immigration_overview || null,
      body.is_popular ? 1 : 0,
      body.is_study_destination ? 1 : 0,
      body.is_work_destination ? 1 : 0,
      body.is_business_destination ? 1 : 0,
      Number(body.display_order || 999),
      body.is_active === false ? 0 : 1,
      body.is_published ? 1 : 0,
      auth.user.id,
    ]
  );

  await logAudit({
    actorUserId: auth.user.id,
    action: 'country.created',
    entityType: 'country',
    entityId: res.insertId,
    details: { name, isoCode },
  });

  return NextResponse.json({ id: res.insertId, slug, message: 'Country created' }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requirePermission('countries.manage');
  if (auth.errorResponse) return auth.errorResponse;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = Number(body.id);
  if (!id) return NextResponse.json({ error: 'Country id required' }, { status: 400 });

  await execute(
    `UPDATE countries SET
      name = COALESCE(?, name),
      capital = COALESCE(?, capital),
      currency_code = COALESCE(?, currency_code),
      official_language = COALESCE(?, official_language),
      official_gov_url = COALESCE(?, official_gov_url),
      short_description = COALESCE(?, short_description),
      immigration_overview = COALESCE(?, immigration_overview),
      is_popular = COALESCE(?, is_popular),
      is_study_destination = COALESCE(?, is_study_destination),
      is_work_destination = COALESCE(?, is_work_destination),
      is_business_destination = COALESCE(?, is_business_destination),
      display_order = COALESCE(?, display_order),
      is_active = COALESCE(?, is_active),
      is_published = COALESCE(?, is_published),
      info_verified_by = ?,
      info_last_updated_at = NOW()
     WHERE id = ?`,
    [
      body.name ?? null,
      body.capital ?? null,
      body.currency_code ?? null,
      body.official_language ?? null,
      body.official_gov_url ?? null,
      body.short_description ?? null,
      body.immigration_overview ?? null,
      typeof body.is_popular === 'boolean' ? (body.is_popular ? 1 : 0) : null,
      typeof body.is_study_destination === 'boolean' ? (body.is_study_destination ? 1 : 0) : null,
      typeof body.is_work_destination === 'boolean' ? (body.is_work_destination ? 1 : 0) : null,
      typeof body.is_business_destination === 'boolean' ? (body.is_business_destination ? 1 : 0) : null,
      body.display_order !== undefined ? Number(body.display_order) : null,
      typeof body.is_active === 'boolean' ? (body.is_active ? 1 : 0) : null,
      typeof body.is_published === 'boolean' ? (body.is_published ? 1 : 0) : null,
      auth.user.id,
      id,
    ]
  );

  await logAudit({
    actorUserId: auth.user.id,
    action: 'country.updated',
    entityType: 'country',
    entityId: id,
  });

  return NextResponse.json({ message: 'Country updated' });
}
