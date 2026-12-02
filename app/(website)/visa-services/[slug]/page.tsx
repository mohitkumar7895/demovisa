import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RowDataPacket } from 'mysql2/promise';
import { ArrowRight } from 'lucide-react';
import { query, queryOne } from '@/lib/db';
import { CountryFlag } from '@/components/shared/CountryFlag';
import { formatCurrency } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = await queryOne<RowDataPacket>(
    'SELECT name, short_description FROM visa_categories WHERE slug = ? LIMIT 1',
    [slug]
  ).catch(() => null);
  if (!cat) return { title: 'Visa Service Not Found' };
  return {
    title: `${cat.name} — Countries & Verified Consultants`,
    description: String(cat.short_description || ''),
  };
}

export default async function VisaServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const category = await queryOne<RowDataPacket>(
    'SELECT * FROM visa_categories WHERE slug = ? AND is_active = 1 LIMIT 1',
    [slug]
  ).catch(() => null);
  if (!category) notFound();

  const countries = await query<RowDataPacket[]>(
    `SELECT c.id, c.iso_code, c.slug, c.name, c.continent,
            cvs.company_service_fee, cvs.default_agent_fee, cvs.fee_currency,
            cvs.government_fee, cvs.government_fee_currency, cvs.government_fee_verified,
            cvs.processing_time_text, cvs.processing_time_verified
     FROM country_visa_services cvs
     JOIN countries c ON c.id = cvs.country_id
     WHERE cvs.visa_category_id = ? AND cvs.is_active = 1 AND cvs.is_published = 1 AND c.is_active = 1
     ORDER BY c.is_popular DESC, c.name ASC`,
    [category.id]
  ).catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <div className="rounded-3xl bg-midnight p-8 sm:p-12 text-white">
        <nav aria-label="Breadcrumb" className="text-xs text-ivory/65 mb-4 flex gap-2">
          <Link href="/" className="hover:text-gold">Home</Link>
          <span>/</span>
          <Link href="/visa-services" className="hover:text-gold">Visa Services</Link>
          <span>/</span>
          <span className="text-gold">{category.name}</span>
        </nav>
        <h1 className="font-serif text-4xl font-bold sm:text-5xl">{category.name}</h1>
        <p className="mt-4 max-w-3xl text-sm sm:text-base text-ivory/80 leading-relaxed">
          {category.description || category.short_description}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={`/agents?visa=${category.slug}`}
            className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-3 text-sm font-bold text-midnight"
          >
            Find {category.name} Specialists <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/eligibility"
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:border-gold"
          >
            Check Eligibility
          </Link>
        </div>
      </div>

      <section>
        <h2 className="font-serif text-3xl font-bold text-midnight mb-6">
          Applicable Destination Countries
        </h2>
        {countries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-8 text-sm text-slate-600">
            Country-specific schedules for {category.name} are being reviewed by compliance. Browse{' '}
            <Link href="/countries" className="font-semibold text-royal underline">
              all 197 countries
            </Link>{' '}
            or submit a consultation request.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {countries.map((c) => (
              <div key={c.id} className="luxury-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CountryFlag isoCode={String(c.iso_code)} name={String(c.name)} />
                    <div>
                      <h3 className="font-serif text-xl font-bold text-midnight">{c.name}</h3>
                      <p className="text-xs text-slate-500">{c.continent}</p>
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-ivory/80 p-3 text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Company Service Fee:</span>
                    <strong className="text-midnight">
                      {formatCurrency(c.company_service_fee, c.fee_currency)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Government Fee:</span>
                    <span className="font-semibold text-midnight">
                      {c.government_fee_verified && c.government_fee !== null
                        ? formatCurrency(c.government_fee, c.government_fee_currency)
                        : 'Pending Verification'}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/countries/${c.slug}`}
                    className="flex-1 text-center rounded-xl border border-royal/20 py-2 text-xs font-semibold text-midnight"
                  >
                    Country Info
                  </Link>
                  <Link
                    href={`/apply?country=${c.slug}&visa=${category.slug}`}
                    className="flex-1 text-center rounded-xl bg-midnight py-2 text-xs font-semibold text-gold"
                  >
                    Apply Now
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
