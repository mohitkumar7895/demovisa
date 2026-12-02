import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { RowDataPacket } from 'mysql2/promise';
import { CheckCircle2 } from 'lucide-react';
import { query } from '@/lib/db';
import { formatCurrency } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Agent Pricing Packages',
  description:
    'Dynamic annual subscription packages for verified immigration agents and consultancy firms.',
};

export default async function PricingPage() {
  const packages = await query<RowDataPacket[]>(
    `SELECT p.*, GROUP_CONCAT(pf.feature_label ORDER BY pf.display_order ASC SEPARATOR '||') AS features_concat
     FROM packages p
     LEFT JOIN package_features pf ON pf.package_id = p.id AND pf.is_included = 1
     WHERE p.is_active = 1
     GROUP BY p.id
     ORDER BY p.display_order ASC`
  ).catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
          Agent Partner Subscriptions
        </p>
        <h1 className="font-serif text-4xl font-bold text-midnight sm:text-5xl">
          Annual Consultancy Packages
        </h1>
        <p className="text-sm text-slate-600">
          Transparent yearly subscription packages. Agents gain marketplace visibility after KYC,
          license approval, and verified subscription payment.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {packages.map((pkg) => {
          const features = String(pkg.features_concat || '')
            .split('||')
            .filter(Boolean);
          const highlighted = Boolean(pkg.is_featured_listing && !pkg.is_priority_listing);
          return (
            <div
              key={pkg.id}
              className={`rounded-3xl p-8 flex flex-col justify-between ${
                highlighted
                  ? 'bg-midnight text-white border-2 border-gold shadow-xl'
                  : 'bg-white border border-royal/15 text-charcoal'
              }`}
            >
              <div>
                <h2 className="font-serif text-2xl font-bold">{pkg.name}</h2>
                <p className={`mt-1 text-xs ${highlighted ? 'text-ivory/75' : 'text-slate-500'}`}>
                  {pkg.tagline}
                </p>
                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-serif text-4xl font-bold text-gold">
                    {formatCurrency(pkg.price, pkg.currency)}
                  </span>
                  <span className="text-xs opacity-75">
                    / {pkg.duration_days} days (+ {pkg.tax_percent}% tax)
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs opacity-85">
                  <div>
                    Countries: {Number(pkg.country_limit) === 0 ? 'Unlimited' : pkg.country_limit}
                  </div>
                  <div>Leads: {Number(pkg.lead_limit) === 0 ? 'Unlimited' : pkg.lead_limit}</div>
                </div>
                <ul className="mt-6 space-y-2.5 text-sm">
                  {features.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-gold mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register?role=agent"
                className={`mt-8 inline-flex items-center justify-center rounded-xl px-5 py-3 text-sm font-bold transition ${
                  highlighted
                    ? 'bg-gold text-midnight hover:bg-gold-light'
                    : 'bg-midnight text-white hover:bg-royal'
                }`}
              >
                Register & Select {pkg.name}
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
