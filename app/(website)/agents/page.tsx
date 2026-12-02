import React from 'react';
import type { Metadata } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { query } from '@/lib/db';
import { AgentsMarketplaceClient } from '@/components/website/AgentsMarketplaceClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Find Verified Immigration Agents',
  description:
    'Search and compare KYC-verified immigration consultants by country, visa type, experience, rating, and consultation fees.',
};

export default async function AgentsPage({
  searchParams,
}: {
  searchParams: Promise<{ country?: string; visa?: string }>;
}) {
  const sp = await searchParams;
  const [countries, visaCategories] = await Promise.all([
    query<RowDataPacket[]>(
      'SELECT slug, name FROM countries WHERE is_active = 1 AND is_published = 1 ORDER BY is_popular DESC, name ASC'
    ).catch(() => []),
    query<RowDataPacket[]>(
      'SELECT slug, name FROM visa_categories WHERE is_active = 1 ORDER BY display_order ASC'
    ).catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl mb-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
          Verified Partner Marketplace
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-midnight sm:text-5xl">
          Find Verified Immigration Agents
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          Every consultant listed here has completed KYC, regulatory license verification, and
          holds an active Border annual subscription.
        </p>
      </div>

      <AgentsMarketplaceClient
        countries={countries.map((c) => ({ slug: String(c.slug), name: String(c.name) }))}
        visaCategories={visaCategories.map((v) => ({ slug: String(v.slug), name: String(v.name) }))}
        initialCountry={sp.country || ''}
        initialVisa={sp.visa || ''}
      />
    </div>
  );
}
