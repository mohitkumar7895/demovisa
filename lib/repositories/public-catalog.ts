import { RowDataPacket } from 'mysql2/promise';
import { query, queryOne } from '@/lib/db';

export interface PublicStats {
  totalCountries: number;
  verifiedAgents: number;
  visaCategories: number;
  totalApplications: number;
}

export async function getPublicSettings(): Promise<Record<string, string>> {
  try {
    const rows = await query<RowDataPacket[]>(
      'SELECT setting_key, setting_value FROM settings WHERE is_public = 1'
    );
    const map: Record<string, string> = {};
    for (const r of rows) {
      map[String(r.setting_key)] = String(r.setting_value ?? '');
    }
    return map;
  } catch {
    return {};
  }
}

export async function getNavigationMenus() {
  try {
    return await query<RowDataPacket[]>(
      'SELECT id, location, label, href, parent_id, open_in_new_tab FROM navigation_menus WHERE is_visible = 1 ORDER BY display_order ASC, id ASC'
    );
  } catch {
    return [];
  }
}

export async function getPublicStats(): Promise<PublicStats> {
  try {
    const row = await queryOne<RowDataPacket>(
      `SELECT
        (SELECT COUNT(*) FROM countries WHERE is_active = 1 AND is_published = 1) AS total_countries,
        (SELECT COUNT(*) FROM agents a JOIN subscriptions s ON s.agent_id = a.id AND s.status IN ('active','trial','grace_period') AND (s.expires_at IS NULL OR s.expires_at > NOW()) WHERE a.is_verified = 1 AND a.approval_status = 'active' AND a.deleted_at IS NULL) AS verified_agents,
        (SELECT COUNT(*) FROM visa_categories WHERE is_active = 1) AS visa_categories,
        (SELECT COUNT(*) FROM applications WHERE deleted_at IS NULL) AS total_applications`
    );
    return {
      totalCountries: Number(row?.total_countries ?? 0),
      verifiedAgents: Number(row?.verified_agents ?? 0),
      visaCategories: Number(row?.visa_categories ?? 0),
      totalApplications: Number(row?.total_applications ?? 0),
    };
  } catch {
    return { totalCountries: 0, verifiedAgents: 0, visaCategories: 0, totalApplications: 0 };
  }
}

export async function getCountriesCatalog(params: {
  search?: string;
  continent?: string;
  destinationType?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 24));
  const offset = (page - 1) * limit;

  const where: string[] = ['c.is_active = 1', 'c.is_published = 1'];
  const values: unknown[] = [];

  if (params.search?.trim()) {
    where.push('(c.name LIKE ? OR c.capital LIKE ? OR c.iso_code LIKE ?)');
    const q = `%${params.search.trim()}%`;
    values.push(q, q, q);
  }
  if (params.continent && params.continent !== 'All') {
    where.push('c.continent = ?');
    values.push(params.continent);
  }
  if (params.destinationType === 'popular') where.push('c.is_popular = 1');
  if (params.destinationType === 'study') where.push('c.is_study_destination = 1');
  if (params.destinationType === 'work') where.push('c.is_work_destination = 1');
  if (params.destinationType === 'business') where.push('c.is_business_destination = 1');

  const whereSql = where.join(' AND ');

  const countRow = await queryOne<RowDataPacket>(
    `SELECT COUNT(*) AS total FROM countries c WHERE ${whereSql}`,
    values
  );
  const total = Number(countRow?.total ?? 0);

  const items = await query<RowDataPacket[]>(
    `SELECT c.id, c.iso_code, c.slug, c.name, c.continent, c.capital, c.currency_code,
            c.official_language, c.flag_url, c.card_image_url, c.short_description,
            c.is_popular, c.is_study_destination, c.is_work_destination, c.is_business_destination,
            (SELECT COUNT(*) FROM country_visa_services cvs WHERE cvs.country_id = c.id AND cvs.is_active = 1 AND cvs.is_published = 1) AS visa_service_count,
            (SELECT COUNT(DISTINCT ac.agent_id)
             FROM agent_countries ac
             JOIN agents a ON a.id = ac.agent_id
             JOIN subscriptions s ON s.agent_id = a.id AND s.status IN ('active','trial','grace_period') AND (s.expires_at IS NULL OR s.expires_at > NOW())
             WHERE ac.country_id = c.id AND ac.is_active = 1 AND a.is_verified = 1 AND a.approval_status = 'active' AND a.deleted_at IS NULL) AS active_agent_count
     FROM countries c
     WHERE ${whereSql}
     ORDER BY c.is_popular DESC, c.display_order ASC, c.name ASC
     LIMIT ${limit} OFFSET ${offset}`,
    values
  );

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getCountryBySlug(slug: string) {
  const country = await queryOne<RowDataPacket>(
    `SELECT * FROM countries WHERE slug = ? AND is_active = 1 AND is_published = 1 LIMIT 1`,
    [slug]
  );
  if (!country) return null;

  const visaServices = await query<RowDataPacket[]>(
    `SELECT cvs.*, vs.name AS service_name, vs.slug AS service_slug, vs.summary, vs.eligibility_text,
            vc.name AS category_name, vc.slug AS category_slug, vc.icon_name
     FROM country_visa_services cvs
     JOIN visa_services vs ON vs.id = cvs.visa_service_id
     JOIN visa_categories vc ON vc.id = cvs.visa_category_id
     WHERE cvs.country_id = ? AND cvs.is_active = 1 AND cvs.is_published = 1 AND vs.is_active = 1 AND vc.is_active = 1
     ORDER BY vc.display_order ASC`,
    [country.id]
  );

  const agents = await query<RowDataPacket[]>(
    `SELECT a.id, a.agent_code, a.company_name, a.slug, a.is_verified, a.is_featured,
            a.years_experience, a.consultation_fee, a.currency, a.rating_avg, a.rating_count,
            u.full_name, ap.company_logo_url, ap.profile_photo_url, ap.city, ap.country, ap.languages_spoken
     FROM agent_countries ac
     JOIN agents a ON a.id = ac.agent_id
     JOIN users u ON u.id = a.user_id
     LEFT JOIN agent_profiles ap ON ap.agent_id = a.id
     JOIN subscriptions s ON s.agent_id = a.id AND s.status IN ('active','trial','grace_period') AND (s.expires_at IS NULL OR s.expires_at > NOW())
     WHERE ac.country_id = ? AND ac.is_active = 1 AND a.is_verified = 1 AND a.approval_status = 'active' AND a.deleted_at IS NULL
     ORDER BY a.is_featured DESC, a.rating_avg DESC`,
    [country.id]
  );

  const requirements = await query<RowDataPacket[]>(
    `SELECT dr.*, dt.name AS document_name, dt.description AS document_description, vc.name AS visa_category_name
     FROM document_requirements dr
     JOIN document_types dt ON dt.id = dr.document_type_id
     LEFT JOIN visa_categories vc ON vc.id = dr.visa_category_id
     WHERE (dr.country_id = ? OR dr.country_id IS NULL) AND dr.is_active = 1
     ORDER BY dr.is_mandatory DESC, dr.display_order ASC`,
    [country.id]
  );

  const faqs = await query<RowDataPacket[]>(
    `SELECT id, question, answer FROM faqs
     WHERE is_active = 1 AND (country_id = ? OR scope = 'global')
     ORDER BY CASE WHEN country_id = ? THEN 0 ELSE 1 END, display_order ASC`,
    [country.id, country.id]
  );

  return { country, visaServices, agents, requirements, faqs };
}

export async function getVerifiedAgentsMarketplace(params: {
  countrySlug?: string;
  visaSlug?: string;
  language?: string;
  minExperience?: number;
  maxFee?: number;
  minRating?: number;
  onlyAvailable?: boolean;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 12));
  const offset = (page - 1) * limit;

  const where: string[] = [
    'a.is_verified = 1',
    "a.approval_status = 'active'",
    'a.deleted_at IS NULL',
    "s.status IN ('active', 'trial', 'grace_period')",
    '(s.expires_at IS NULL OR s.expires_at > NOW())',
  ];
  const values: unknown[] = [];

  if (params.countrySlug) {
    where.push(
      `EXISTS (SELECT 1 FROM agent_countries ac JOIN countries c ON c.id = ac.country_id WHERE ac.agent_id = a.id AND ac.is_active = 1 AND c.slug = ?)`
    );
    values.push(params.countrySlug);
  }
  if (params.visaSlug) {
    where.push(
      `EXISTS (SELECT 1 FROM agent_services ags JOIN visa_categories vc ON vc.id = ags.visa_category_id WHERE ags.agent_id = a.id AND ags.is_active = 1 AND vc.slug = ?)`
    );
    values.push(params.visaSlug);
  }
  if (params.minExperience !== undefined) {
    where.push('a.years_experience >= ?');
    values.push(params.minExperience);
  }
  if (params.maxFee !== undefined) {
    where.push('a.consultation_fee <= ?');
    values.push(params.maxFee);
  }
  if (params.minRating !== undefined) {
    where.push('a.rating_avg >= ?');
    values.push(params.minRating);
  }
  if (params.onlyAvailable) {
    where.push('a.is_available = 1');
  }
  if (params.language) {
    where.push('JSON_SEARCH(ap.languages_spoken, "one", ?) IS NOT NULL');
    values.push(params.language);
  }

  const whereSql = where.join(' AND ');
  const countRow = await queryOne<RowDataPacket>(
    `SELECT COUNT(DISTINCT a.id) AS total
     FROM agents a
     JOIN subscriptions s ON s.agent_id = a.id
     LEFT JOIN agent_profiles ap ON ap.agent_id = a.id
     WHERE ${whereSql}`,
    values
  );

  const items = await query<RowDataPacket[]>(
    `SELECT DISTINCT a.id, a.agent_code, a.company_name, a.slug, a.is_verified, a.is_featured,
            a.years_experience, a.consultation_fee, a.currency, a.rating_avg, a.rating_count, a.is_available,
            u.full_name, ap.company_logo_url, ap.profile_photo_url, ap.city, ap.country, ap.headline, ap.languages_spoken,
            p.is_priority_listing,
            (SELECT al.license_number FROM agent_licenses al WHERE al.agent_id = a.id AND al.verification_status = 'verified' ORDER BY al.id DESC LIMIT 1) AS license_number,
            (SELECT al.issuing_authority FROM agent_licenses al WHERE al.agent_id = a.id AND al.verification_status = 'verified' ORDER BY al.id DESC LIMIT 1) AS issuing_authority,
            (SELECT GROUP_CONCAT(DISTINCT c2.name SEPARATOR ', ') FROM agent_countries ac2 JOIN countries c2 ON c2.id = ac2.country_id WHERE ac2.agent_id = a.id AND ac2.is_active = 1) AS countries_served,
            (SELECT GROUP_CONCAT(DISTINCT vc2.name SEPARATOR ', ') FROM agent_services as2 JOIN visa_categories vc2 ON vc2.id = as2.visa_category_id WHERE as2.agent_id = a.id AND as2.is_active = 1) AS visa_services
     FROM agents a
     JOIN users u ON u.id = a.user_id
     JOIN subscriptions s ON s.agent_id = a.id
     JOIN packages p ON p.id = s.package_id
     LEFT JOIN agent_profiles ap ON ap.agent_id = a.id
     WHERE ${whereSql}
     ORDER BY p.is_priority_listing DESC, a.is_featured DESC, a.rating_avg DESC, a.years_experience DESC
     LIMIT ${limit} OFFSET ${offset}`,
    values
  );

  const total = Number(countRow?.total ?? 0);
  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getHomePageData() {
  const [settings, stats, popularCountries, visaCategories, sections, packages, testimonials, blogs, faqs, featuredAgents] =
    await Promise.all([
      getPublicSettings(),
      getPublicStats(),
      query<RowDataPacket[]>(
        `SELECT id, iso_code, slug, name, continent, capital, flag_url, card_image_url, short_description
         FROM countries WHERE is_active = 1 AND is_published = 1 AND is_popular = 1
         ORDER BY display_order ASC LIMIT 8`
      ),
      query<RowDataPacket[]>(
        `SELECT id, slug, name, icon_name, short_description
         FROM visa_categories WHERE is_active = 1 ORDER BY display_order ASC`
      ),
      query<RowDataPacket[]>(
        `SELECT section_key, title, subtitle, content_json, is_visible
         FROM website_sections WHERE page_slug = 'home' AND status = 'published' ORDER BY display_order ASC`
      ),
      query<RowDataPacket[]>(
        `SELECT p.*, GROUP_CONCAT(pf.feature_label ORDER BY pf.display_order ASC SEPARATOR '||') AS features_concat
         FROM packages p
         LEFT JOIN package_features pf ON pf.package_id = p.id AND pf.is_included = 1
         WHERE p.is_active = 1
         GROUP BY p.id
         ORDER BY p.display_order ASC`
      ),
      query<RowDataPacket[]>(
        `SELECT * FROM testimonials WHERE is_active = 1 AND is_verified = 1 ORDER BY is_featured DESC, id DESC LIMIT 6`
      ),
      query<RowDataPacket[]>(
        `SELECT b.id, b.slug, b.title, b.excerpt, b.featured_image_url, b.post_type, b.published_at, bc.name AS category_name
         FROM blogs b LEFT JOIN blog_categories bc ON bc.id = b.category_id
         WHERE b.status = 'published' ORDER BY b.published_at DESC, b.id DESC LIMIT 4`
      ),
      query<RowDataPacket[]>(
        `SELECT id, question, answer FROM faqs WHERE is_active = 1 AND scope = 'global' ORDER BY display_order ASC LIMIT 6`
      ),
      getVerifiedAgentsMarketplace({ limit: 6 }).then((r) => r.items).catch(() => []),
    ]);

  return {
    settings,
    stats,
    popularCountries,
    visaCategories,
    sections,
    packages,
    testimonials,
    blogs,
    faqs,
    featuredAgents,
  };
}
