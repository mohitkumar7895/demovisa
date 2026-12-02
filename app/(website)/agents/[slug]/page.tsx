import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RowDataPacket } from 'mysql2/promise';
import { BadgeCheck, Calendar, Globe, ShieldCheck, Star, ArrowRight } from 'lucide-react';
import { query, queryOne } from '@/lib/db';
import { formatCurrency } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function AgentProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const agent = await queryOne<RowDataPacket>(
    `SELECT a.*, u.full_name, ap.headline, ap.about, ap.city, ap.country, ap.website_url, ap.languages_spoken
     FROM agents a
     JOIN users u ON u.id = a.user_id
     LEFT JOIN agent_profiles ap ON ap.agent_id = a.id
     WHERE a.slug = ? AND a.is_verified = 1 AND a.approval_status = 'active' AND a.deleted_at IS NULL
     LIMIT 1`,
    [slug]
  ).catch(() => null);

  if (!agent) notFound();

  const [licenses, countries, services, reviews] = await Promise.all([
    query<RowDataPacket[]>(
      "SELECT license_number, issuing_authority, expiry_date FROM agent_licenses WHERE agent_id = ? AND verification_status = 'verified'",
      [agent.id]
    ).catch(() => []),
    query<RowDataPacket[]>(
      'SELECT c.name, c.slug FROM agent_countries ac JOIN countries c ON c.id = ac.country_id WHERE ac.agent_id = ? AND ac.is_active = 1',
      [agent.id]
    ).catch(() => []),
    query<RowDataPacket[]>(
      `SELECT ags.*, c.name AS country_name, vc.name AS visa_name
       FROM agent_services ags
       JOIN countries c ON c.id = ags.country_id
       JOIN visa_categories vc ON vc.id = ags.visa_category_id
       WHERE ags.agent_id = ? AND ags.is_active = 1`,
      [agent.id]
    ).catch(() => []),
    query<RowDataPacket[]>(
      `SELECT r.*, u.full_name AS customer_name
       FROM reviews r JOIN customers cu ON cu.id = r.customer_id JOIN users u ON u.id = cu.user_id
       WHERE r.agent_id = ? AND r.is_published = 1 ORDER BY r.created_at DESC LIMIT 10`,
      [agent.id]
    ).catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="rounded-3xl bg-midnight p-8 sm:p-10 text-white flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-semibold text-emerald-300">
            <BadgeCheck className="h-4 w-4" />
            KYC & Licence Verified Consultant
          </div>
          <h1 className="font-serif text-4xl font-bold">{agent.company_name}</h1>
          <p className="text-sm text-ivory/80">
            Lead Consultant: {agent.full_name} • {agent.years_experience} Years Experience •{' '}
            {agent.city}, {agent.country}
          </p>
          <div className="flex items-center gap-4 text-sm text-gold">
            <span className="inline-flex items-center gap-1">
              <Star className="h-4 w-4 fill-gold" />
              {Number(agent.rating_avg || 0).toFixed(1)} ({agent.rating_count} verified reviews)
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-3 shrink-0">
          <Link
            href={`/apply?agent=${agent.id}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3.5 text-sm font-bold text-midnight"
          >
            Select Agent & Apply <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href={`/book-consultation?agent=${agent.id}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-royal px-6 py-3 text-sm font-semibold text-white"
          >
            <Calendar className="h-4 w-4 text-gold" />
            Book Consultation ({formatCurrency(agent.consultation_fee, agent.currency)})
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          <section className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
            <h2 className="font-serif text-2xl font-bold text-midnight">Practice Overview</h2>
            <p className="text-sm leading-relaxed text-slate-600">
              {agent.about || agent.headline || 'Verified global immigration advisory practice.'}
            </p>
          </section>

          <section className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-midnight">
              Service Charges by Country & Visa
            </h2>
            {services.length === 0 ? (
              <p className="text-sm text-slate-500">Standard consultation fee applies.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-royal/10 text-left text-xs text-slate-500">
                      <th className="py-2">Country</th>
                      <th className="py-2">Visa Category</th>
                      <th className="py-2">Consultancy Fee</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((s) => (
                      <tr key={s.id} className="border-b border-royal/5">
                        <td className="py-3 font-medium">{s.country_name}</td>
                        <td className="py-3">{s.visa_name}</td>
                        <td className="py-3 font-bold text-midnight">
                          {formatCurrency(s.consultancy_fee, s.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4">
            <h2 className="font-serif text-2xl font-bold text-midnight">Verified Client Reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No verified reviews submitted yet.</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-xl bg-ivory/60 p-4 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-midnight">{r.customer_name}</span>
                      <span className="text-xs font-semibold text-gold">{r.rating} / 5 ★</span>
                    </div>
                    <p className="text-xs text-slate-600">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
            <h3 className="font-serif text-xl font-bold text-midnight flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-gold" /> Verified Licenses
            </h3>
            {licenses.map((l, idx) => (
              <div key={idx} className="rounded-xl bg-ivory p-3 text-xs space-y-1">
                <div className="font-bold text-midnight">{l.license_number}</div>
                <div className="text-slate-600">{l.issuing_authority}</div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-royal/15 bg-white p-6 space-y-3">
            <h3 className="font-serif text-xl font-bold text-midnight flex items-center gap-2">
              <Globe className="h-5 w-5 text-gold" /> Countries Served
            </h3>
            <div className="flex flex-wrap gap-2">
              {countries.map((c) => (
                <Link
                  key={c.slug}
                  href={`/countries/${c.slug}`}
                  className="rounded-full border border-royal/15 px-3 py-1 text-xs font-medium text-midnight hover:border-gold"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
