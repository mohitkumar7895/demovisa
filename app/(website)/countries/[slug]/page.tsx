import React from 'react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  BadgeCheck,
  Building,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileCheck,
  Globe,
  Languages,
  Landmark,
  ShieldAlert,
  Star,
} from 'lucide-react';
import { getCountryBySlug } from '@/lib/repositories/public-catalog';
import { CountryFlag } from '@/components/shared/CountryFlag';
import { formatCurrency, formatDateUTC } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCountryBySlug(slug).catch(() => null);
  if (!data) return { title: 'Country Not Found' };
  return {
    title: data.country.seo_title || `${data.country.name} Immigration & Visa Services`,
    description:
      data.country.seo_description ||
      `Explore ${data.country.name} visa categories, verified consultants, required documents, and official immigration resources.`,
  };
}

export default async function CountryDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getCountryBySlug(slug).catch(() => null);
  if (!data) notFound();

  const { country, visaServices, agents, requirements, faqs } = data;

  const faqSchema =
    faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((f) => ({
            '@type': 'Question',
            name: f.question,
            acceptedAnswer: { '@type': 'Answer', text: f.answer },
          })),
        }
      : null;

  return (
    <div className="pb-16">
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}

      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-midnight text-white border-b border-gold/25">
        <Image
          src="/images/global-skyline.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-20 pointer-events-none"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-ivory/65 flex items-center gap-2">
            <Link href="/" className="hover:text-gold">Home</Link>
            <span>/</span>
            <Link href="/countries" className="hover:text-gold">Countries</Link>
            <span>/</span>
            <span className="text-gold">{country.name}</span>
          </nav>

          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-4 max-w-3xl">
              <div className="flex items-center gap-4">
                <CountryFlag isoCode={String(country.iso_code)} name={String(country.name)} size="lg" />
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-gold">
                    {country.continent} • {country.iso_code}
                  </span>
                  <h1 className="font-serif text-4xl font-bold sm:text-5xl">{country.name}</h1>
                </div>
              </div>
              <p className="text-sm sm:text-base text-ivory/80 leading-relaxed">
                {country.immigration_overview || country.short_description}
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2 sm:grid-cols-4 text-xs">
                <div className="rounded-xl bg-royal/60 border border-white/10 p-3">
                  <div className="text-ivory/60 flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-gold" /> Capital
                  </div>
                  <div className="mt-1 font-semibold">{country.capital || '—'}</div>
                </div>
                <div className="rounded-xl bg-royal/60 border border-white/10 p-3">
                  <div className="text-ivory/60 flex items-center gap-1.5">
                    <Landmark className="h-3.5 w-3.5 text-gold" /> Currency
                  </div>
                  <div className="mt-1 font-semibold">
                    {country.currency_code} ({country.currency_name || '—'})
                  </div>
                </div>
                <div className="rounded-xl bg-royal/60 border border-white/10 p-3">
                  <div className="text-ivory/60 flex items-center gap-1.5">
                    <Languages className="h-3.5 w-3.5 text-gold" /> Language
                  </div>
                  <div className="mt-1 font-semibold">{country.official_language || '—'}</div>
                </div>
                <div className="rounded-xl bg-royal/60 border border-white/10 p-3">
                  <div className="text-ivory/60 flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5 text-gold" /> Updated
                  </div>
                  <div className="mt-1 font-semibold">
                    {formatDateUTC(country.info_last_updated_at || country.updated_at)}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 shrink-0">
              <Link
                href={`/apply?country=${country.slug}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3.5 text-sm font-bold text-midnight hover:bg-gold-light transition"
              >
                Apply Now <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={`/book-consultation?country=${country.slug}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-royal px-6 py-3 text-sm font-semibold text-white hover:bg-royal/80 transition"
              >
                Book Consultation
              </Link>
              {country.official_gov_url && (
                <a
                  href={String(country.official_gov_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 px-5 py-2.5 text-xs text-ivory/85 hover:border-gold hover:text-gold transition"
                >
                  <Globe className="h-3.5 w-3.5 text-gold" />
                  Official Government Portal
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8 space-y-14">
        {/* Visa Categories & Transparent Fee Structure */}
        <section>
          <div className="mb-6">
            <h2 className="font-serif text-3xl font-bold text-midnight">
              Available Visa Pathways & Fee Breakdown
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Official government visa fees and processing durations are shown only after admin
              verification from sovereign immigration portals.
            </p>
          </div>

          {visaServices.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-8 text-sm text-slate-600">
              Country-specific visa fee schedules are awaiting compliance review by administration.
              You may still{' '}
              <Link href={`/book-consultation?country=${country.slug}`} className="font-semibold text-royal underline">
                book a consultation
              </Link>{' '}
              or contact an advisor for verified official guidance.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {visaServices.map((vs) => (
                <div key={vs.id} className="rounded-2xl border border-royal/15 bg-white p-6 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-serif text-xl font-bold text-midnight">
                        {vs.category_name}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">{vs.service_name}</p>
                    </div>
                    <Link
                      href={`/apply?country=${country.slug}&visa=${vs.category_slug}`}
                      className="rounded-lg bg-midnight px-3.5 py-1.5 text-xs font-semibold text-gold hover:bg-royal"
                    >
                      Select
                    </Link>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {vs.eligibility_notes || vs.summary}
                  </p>

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-ivory/70 p-3.5 text-xs">
                    <div>
                      <span className="text-slate-500 block">Government Fee</span>
                      {vs.government_fee_verified && vs.government_fee !== null ? (
                        <span className="font-bold text-midnight">
                          {formatCurrency(vs.government_fee, vs.government_fee_currency)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
                          <ShieldAlert className="h-3.5 w-3.5" /> Pending Official Verification
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-500 block">Est. Processing Time</span>
                      {vs.processing_time_verified && vs.processing_time_text ? (
                        <span className="font-bold text-midnight">{vs.processing_time_text}</span>
                      ) : (
                        <span className="text-amber-800 font-medium">Consult Official Portal</span>
                      )}
                    </div>
                    <div>
                      <span className="text-slate-500 block">Company Service Fee</span>
                      <span className="font-bold text-midnight">
                        {formatCurrency(vs.company_service_fee, vs.fee_currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Starting Agent Fee</span>
                      <span className="font-bold text-midnight">
                        {formatCurrency(vs.default_agent_fee, vs.fee_currency)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Required Documents Checklist */}
        <section>
          <h2 className="font-serif text-3xl font-bold text-midnight mb-5">
            Required Document Checklist
          </h2>
          {requirements.length === 0 ? (
            <div className="rounded-2xl border border-royal/10 bg-white p-6 text-sm text-slate-600">
              Standard identity, valid passport (6+ months validity recommended), financial proof,
              and purpose-specific supporting documents apply. Exact checklist is finalized once you
              select a visa category.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {requirements.map((req) => (
                <div key={req.id} className="rounded-xl border border-royal/10 bg-white p-4 flex items-start gap-3">
                  <FileCheck className="h-5 w-5 text-gold shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-midnight">
                      {req.document_name}{' '}
                      <span className="text-[11px] font-medium text-royal">
                        ({req.is_mandatory ? 'Mandatory' : 'Optional'})
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {req.instructions || req.document_description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Verified Agents for Country */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-serif text-3xl font-bold text-midnight">
              Verified Agents Serving {country.name}
            </h2>
            <Link href={`/agents?country=${country.slug}`} className="text-sm font-semibold text-royal">
              Compare All →
            </Link>
          </div>
          {agents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-8 text-sm text-slate-600">
              No active verified agents are currently mapped to {country.name}. You can submit an
              application requesting Admin Assignment and our team will match a licensed partner.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {agents.map((ag) => (
                <div key={ag.id} className="luxury-card rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-serif text-xl font-bold text-midnight flex items-center gap-1.5">
                        {ag.company_name}
                        <BadgeCheck className="h-4 w-4 text-emerald-600" />
                      </h3>
                      <p className="text-xs text-slate-500">{ag.full_name}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-midnight">
                      <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                      {Number(ag.rating_avg || 0).toFixed(1)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    Experience: {ag.years_experience} years • Consultation:{' '}
                    <strong className="text-midnight">
                      {formatCurrency(ag.consultation_fee, ag.currency)}
                    </strong>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/agents/${ag.slug}`}
                      className="flex-1 text-center rounded-xl border border-royal/20 py-2 text-xs font-semibold text-midnight hover:border-gold"
                    >
                      Profile
                    </Link>
                    <Link
                      href={`/apply?country=${country.slug}&agent=${ag.id}`}
                      className="flex-1 text-center rounded-xl bg-midnight py-2 text-xs font-semibold text-gold hover:bg-royal"
                    >
                      Select Agent
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Country FAQs */}
        {faqs.length > 0 && (
          <section>
            <h2 className="font-serif text-3xl font-bold text-midnight mb-5">
              {country.name} Immigration FAQs
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {faqs.map((faq) => (
                <div key={faq.id} className="rounded-2xl border border-royal/10 bg-white p-5">
                  <h3 className="text-sm font-bold text-midnight flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-gold shrink-0" />
                    {faq.question}
                  </h3>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
