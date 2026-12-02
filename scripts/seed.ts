import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { COUNTRIES_197 } from '../lib/data/countries-197';

async function main() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'border',
    multipleStatements: true,
    timezone: 'Z',
  });

  try {
    console.log('Seeding core tables from database/seed.sql...');
    const seedPath = path.resolve(process.cwd(), 'database', 'seed.sql');
    const seedSql = await fs.readFile(seedPath, 'utf8');
    await connection.query(seedSql);

    // Load region map
    const [regionRows] = await connection.query<mysql.RowDataPacket[]>(
      'SELECT id, name FROM country_regions'
    );
    const regionMap = new Map<string, number>();
    for (const r of regionRows) {
      regionMap.set(String(r.name), Number(r.id));
    }

    console.log(`Seeding ${COUNTRIES_197.length} countries...`);
    for (let i = 0; i < COUNTRIES_197.length; i++) {
      const c = COUNTRIES_197[i];
      const regionId = regionMap.get(c.continent) ?? null;
      const flagUrl = `/flags/${c.iso_code.toLowerCase()}.svg`;
      const bannerUrl = `/images/destinations/global-skyline.svg`;
      const cardUrl = `/images/destinations/global-skyline.svg`;

      await connection.execute(
        `INSERT INTO countries (
          iso_code, iso3_code, slug, name, region_id, continent, capital,
          currency_code, currency_name, official_language, flag_url,
          banner_image_url, card_image_url, short_description, official_gov_url,
          is_popular, is_study_destination, is_work_destination, is_business_destination,
          display_order, is_active, is_published
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          continent = VALUES(continent),
          region_id = VALUES(region_id),
          capital = VALUES(capital),
          currency_code = VALUES(currency_code),
          currency_name = VALUES(currency_name),
          official_language = VALUES(official_language),
          official_gov_url = VALUES(official_gov_url)`,
        [
          c.iso_code,
          c.iso3_code,
          c.slug,
          c.name,
          regionId,
          c.continent,
          c.capital,
          c.currency_code,
          c.currency_name,
          c.official_language,
          flagUrl,
          bannerUrl,
          cardUrl,
          `Explore verified immigration pathways, official government resources, and licensed consultants for ${c.name}.`,
          c.official_gov_url,
          c.is_popular ? 1 : 0,
          c.is_study_destination ? 1 : 0,
          c.is_work_destination ? 1 : 0,
          c.is_business_destination ? 1 : 0,
          i + 1,
        ]
      );
    }

    // Seed baseline Visa Services mapped to the 14 Visa Categories
    const [catRows] = await connection.query<mysql.RowDataPacket[]>(
      'SELECT id, slug, name, short_description FROM visa_categories'
    );
    for (const cat of catRows) {
      await connection.execute(
        `INSERT IGNORE INTO visa_services (slug, visa_category_id, name, summary, is_active)
         VALUES (?, ?, ?, ?, 1)`,
        [
          `${cat.slug}-standard`,
          cat.id,
          `${cat.name} Advisory & Filing`,
          cat.short_description || `End-to-end eligibility review, checklist preparation, and filing guidance for ${cat.name}.`,
        ]
      );
    }

    // Link popular countries with baseline visa services (with government_fee=NULL, verified=0 so unverified fees are never invented)
    const [popCountries] = await connection.query<mysql.RowDataPacket[]>(
      'SELECT id FROM countries WHERE is_popular = 1'
    );
    const [services] = await connection.query<mysql.RowDataPacket[]>(
      'SELECT id, visa_category_id FROM visa_services LIMIT 8'
    );
    for (const country of popCountries) {
      for (const svc of services) {
        await connection.execute(
          `INSERT IGNORE INTO country_visa_services (
            country_id, visa_service_id, visa_category_id,
            government_fee, government_fee_verified,
            company_service_fee, default_agent_fee, fee_currency,
            processing_time_text, processing_time_verified,
            is_active, is_published
          ) VALUES (?, ?, ?, NULL, 0, 2499.00, 4999.00, 'INR', NULL, 0, 1, 1)`,
          [country.id, svc.id, svc.visa_category_id]
        );
      }
    }

    console.log('Seed completed successfully.');
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
