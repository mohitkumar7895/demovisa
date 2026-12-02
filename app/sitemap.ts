import type { MetadataRoute } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const staticRoutes = [
    '',
    '/about',
    '/countries',
    '/visa-services',
    '/agents',
    '/compare-agents',
    '/eligibility',
    '/pricing',
    '/apply',
    '/book-consultation',
    '/track-application',
    '/blogs',
    '/news',
    '/faqs',
    '/contact',
    '/privacy-policy',
    '/terms-and-conditions',
    '/refund-policy',
    '/disclaimer',
    '/data-protection-policy',
  ].map((p) => ({
    url: `${base}${p}`,
    lastModified: new Date(),
  }));

  try {
    const [countries, visas, blogs] = await Promise.all([
      query<RowDataPacket[]>('SELECT slug, updated_at FROM countries WHERE is_active = 1 AND is_published = 1'),
      query<RowDataPacket[]>('SELECT slug, updated_at FROM visa_categories WHERE is_active = 1'),
      query<RowDataPacket[]>("SELECT slug, updated_at FROM blogs WHERE status = 'published'"),
    ]);

    return [
      ...staticRoutes,
      ...countries.map((c) => ({
        url: `${base}/countries/${c.slug}`,
        lastModified: c.updated_at ? new Date(c.updated_at) : new Date(),
      })),
      ...visas.map((v) => ({
        url: `${base}/visa-services/${v.slug}`,
        lastModified: v.updated_at ? new Date(v.updated_at) : new Date(),
      })),
      ...blogs.map((b) => ({
        url: `${base}/blogs/${b.slug}`,
        lastModified: b.updated_at ? new Date(b.updated_at) : new Date(),
      })),
    ];
  } catch {
    return staticRoutes;
  }
}
