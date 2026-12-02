import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { RowDataPacket } from 'mysql2/promise';
import { ArrowRight, Plane } from 'lucide-react';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Visa Services & Categories',
  description:
    'Explore tourist, student, work, business, skilled migration, investor, family, and digital nomad visa services worldwide.',
};

export default async function VisaServicesPage() {
  const categories = await query<RowDataPacket[]>(
    `SELECT vc.*,
            (SELECT COUNT(*) FROM country_visa_services cvs WHERE cvs.visa_category_id = vc.id AND cvs.is_active = 1 AND cvs.is_published = 1) AS country_count
     FROM visa_categories vc
     WHERE vc.is_active = 1
     ORDER BY vc.display_order ASC, vc.name ASC`
  ).catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl mb-10">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
          Visa Catalog
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-midnight sm:text-5xl">
          Global Visa Categories & Advisory Services
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          Select a visa category to inspect eligible destination countries, document checklists,
          and verified immigration specialists.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/visa-services/${cat.slug}`}
            className="luxury-card rounded-2xl p-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-midnight text-gold">
                  <Plane className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-ivory px-3 py-1 text-xs font-semibold text-royal">
                  {cat.country_count} Destinations
                </span>
              </div>
              <h2 className="font-serif text-2xl font-bold text-midnight">{cat.name}</h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {cat.short_description}
              </p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold text-royal">
              Explore {cat.name} <ArrowRight className="h-3.5 w-3.5 text-gold" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
