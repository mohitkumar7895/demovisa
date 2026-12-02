import React from 'react';
import type { Metadata } from 'next';
import { getCountriesCatalog } from '@/lib/repositories/public-catalog';
import { CountriesCatalogClient } from '@/components/website/CountriesCatalogClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Explore 197 Immigration Destinations',
  description:
    'Search and filter all 197 configurable countries by continent, study, work, business, and popular destinations.',
};

export default async function CountriesPage() {
  const initial = await getCountriesCatalog({ page: 1, limit: 24 }).catch(() => ({
    items: [],
    total: 0,
    totalPages: 1,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-10 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
          Global Directory
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-midnight sm:text-5xl">
          Explore {initial.total || 197} Global Destinations
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          Every destination card connects directly to verified country profiles, available visa
          pathways, official government portals, and active licensed immigration agents.
        </p>
      </div>

      <CountriesCatalogClient
        initialItems={initial.items as never[]}
        initialTotal={initial.total}
        initialTotalPages={initial.totalPages}
      />
    </div>
  );
}
