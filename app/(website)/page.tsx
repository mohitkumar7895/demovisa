import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Compass,
  HelpCircle,
  Lock,
  Plane,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { getHomePageData } from '@/lib/repositories/public-catalog';
import { HeroSection } from '@/components/website/HeroSection';
import { CountryFlag } from '@/components/shared/CountryFlag';
import { GsapScrollReveal } from '@/components/animations/GsapScrollReveal';
import { LeadEnquiryForm } from '@/components/website/LeadEnquiryForm';
import { formatCurrency } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const data = await getHomePageData().catch(() => ({
    settings: {} as Record<string, string>,
    stats: { totalCountries: 0, verifiedAgents: 0, visaCategories: 0, totalApplications: 0 },
    popularCountries: [],
    visaCategories: [],
    sections: [],
    packages: [],
    testimonials: [],
    blogs: [],
    faqs: [],
    featuredAgents: [],
  }));

  const sectionMap = new Map(data.sections.map((s) => [String(s.section_key), s]));
  const heroSection = sectionMap.get('hero');
  const heroJson = (heroSection?.content_json || {}) as { badgeText?: string };
  const howItWorks = sectionMap.get('how_it_works');
  const howSteps = ((howItWorks?.content_json as { steps?: Array<{ step: string; title: string; description: string }> })?.steps) || [
    {
      step: '01',
      title: 'Select Country & Visa',
      description: 'Compare destination requirements, official links, and eligible visa pathways.',
    },
    {
      step: '02',
      title: 'Choose a Licensed Agent',
      description: 'Compare verified credentials, languages spoken, ratings, and consultancy charges.',
    },
    {
      step: '03',
      title: 'Encrypted Document Vault',
      description: 'Upload your passport and checklist documents to private encrypted storage.',
    },
    {
      step: '04',
      title: 'Verified Execution',
      description: 'Complete server-verified payments, message your agent securely, and track milestones.',
    },
  ];

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: data.settings.site_name || 'BORDER Global Immigration',
    url: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
    description: data.settings.site_tagline || 'Global Immigration & Verified Visa Agent Platform',
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
      />

      <HeroSection
        heading={String(heroSection?.title || 'Your Gateway to a World Without Borders')}
        subheading={String(
          heroSection?.subtitle ||
            'Discover global opportunities, connect with verified immigration experts and begin your international journey with confidence.'
        )}
        badgeText={String(heroJson.badgeText || 'Enterprise Global Immigration & Verified Agent Platform')}
        stats={data.stats}
        popularCountries={data.popularCountries.map((c) => ({
          slug: String(c.slug),
          name: String(c.name),
        }))}
        visaCategories={data.visaCategories.map((v) => ({
          slug: String(v.slug),
          name: String(v.name),
        }))}
      />

      {/* Popular Immigration Destinations */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <GsapScrollReveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
                Global Destinations
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-midnight sm:text-4xl">
                Popular Immigration Destinations
              </h2>
            </div>
            <Link
              href="/countries"
              className="inline-flex items-center gap-2 rounded-xl border border-royal/20 bg-white px-5 py-2.5 text-sm font-semibold text-midnight hover:border-gold transition"
            >
              Explore All {data.stats.totalCountries || 197} Countries
              <ArrowRight className="h-4 w-4 text-gold" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {data.popularCountries.map((country) => (
              <Link
                key={country.slug}
                href={`/countries/${country.slug}`}
                className="luxury-card group rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="relative h-36 bg-gradient-to-br from-midnight via-royal to-midnight p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <CountryFlag isoCode={String(country.iso_code)} name={String(country.name)} />
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-gold">
                      {country.continent}
                    </span>
                  </div>
                  <div className="text-white">
                    <h3 className="font-serif text-xl font-bold group-hover:text-gold transition">
                      {country.name}
                    </h3>
                    <p className="text-xs text-ivory/70">Capital: {country.capital || '—'}</p>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <p className="text-xs leading-relaxed text-slate-600 line-clamp-2">
                    {country.short_description}
                  </p>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-royal group-hover:text-gold">
                    Explore Country <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </GsapScrollReveal>
      </section>

      {/* Visa Categories */}
      <section className="bg-white border-y border-royal/10 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <GsapScrollReveal>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
                  Structured Pathways
                </p>
                <h2 className="mt-2 font-serif text-3xl font-bold text-midnight sm:text-4xl">
                  Visa Categories & Services
                </h2>
              </div>
              <Link
                href="/visa-services"
                className="inline-flex items-center gap-2 text-sm font-semibold text-royal hover:text-gold"
              >
                View All Visa Services <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.visaCategories.slice(0, 8).map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/visa-services/${cat.slug}`}
                  className="rounded-2xl border border-royal/10 bg-ivory/60 p-5 hover:border-gold hover:bg-white transition"
                >
                  <Plane className="h-6 w-6 text-gold mb-3" />
                  <h3 className="font-serif text-lg font-bold text-midnight">{cat.name}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">
                    {cat.short_description}
                  </p>
                </Link>
              ))}
            </div>
          </GsapScrollReveal>
        </div>
      </section>

      {/* Featured Verified Agents */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <GsapScrollReveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-10">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
                KYC & License Verified
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-midnight sm:text-4xl">
                Featured Verified Immigration Agents
              </h2>
            </div>
            <Link
              href="/agents"
              className="inline-flex items-center gap-2 rounded-xl bg-midnight px-5 py-2.5 text-sm font-semibold text-gold hover:bg-royal transition"
            >
              Browse Agent Marketplace <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {data.featuredAgents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-10 text-center">
              <ShieldCheck className="mx-auto h-10 w-10 text-gold mb-3" />
              <h3 className="font-serif text-xl font-bold text-midnight">
                Verified Consultants Onboarding
              </h3>
              <p className="mt-2 text-sm text-slate-600 max-w-lg mx-auto">
                Only immigration partners who complete KYC, license verification, and an active
                yearly subscription appear in the public marketplace.
              </p>
              <Link
                href="/register?role=agent"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-bold text-midnight"
              >
                Register as a Verified Agent
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {data.featuredAgents.map((ag) => (
                <div key={ag.id} className="luxury-card rounded-2xl p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-serif text-xl font-bold text-midnight">
                            {ag.company_name}
                          </h3>
                          <BadgeCheck className="h-5 w-5 text-emerald-600" aria-label="Verified Agent" />
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{ag.full_name}</p>
                      </div>
                      {ag.is_featured ? (
                        <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[11px] font-bold text-midnight">
                          Featured
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-600">
                      <span>{ag.years_experience} yrs experience</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-midnight">
                        <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                        {Number(ag.rating_avg || 0).toFixed(1)} ({ag.rating_count || 0})
                      </span>
                    </div>
                    {ag.license_number && (
                      <p className="mt-2 text-[11px] text-slate-500">
                        License: {ag.license_number} ({ag.issuing_authority})
                      </p>
                    )}
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-royal/10 pt-4">
                    <div>
                      <div className="text-[11px] text-slate-500">Consultation</div>
                      <div className="text-sm font-bold text-midnight">
                        {formatCurrency(ag.consultation_fee, ag.currency || 'INR')}
                      </div>
                    </div>
                    <Link
                      href={`/agents/${ag.slug}`}
                      className="rounded-xl bg-midnight px-4 py-2 text-xs font-semibold text-white hover:bg-royal transition"
                    >
                      View Profile
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GsapScrollReveal>
      </section>

      {/* How the Platform Works + Why Choose Border */}
      <section className="bg-midnight text-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-14">
          <GsapScrollReveal>
            <div className="text-center max-w-2xl mx-auto">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
                End-to-End Execution
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
                {String(howItWorks?.title || 'How Border Works')}
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {howSteps.map((s) => (
                <div
                  key={s.step}
                  className="rounded-2xl border border-gold/25 bg-royal/45 p-6 space-y-3"
                >
                  <span className="font-serif text-3xl font-bold text-gold">{s.step}</span>
                  <h3 className="font-serif text-xl font-semibold text-white">{s.title}</h3>
                  <p className="text-sm text-ivory/75 leading-relaxed">{s.description}</p>
                </div>
              ))}
            </div>
          </GsapScrollReveal>

          {/* Why Choose Border — Luxury Visual Showcase */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="group overflow-hidden rounded-2xl border border-gold/25 bg-royal/40">
              <div className="relative h-48 w-full overflow-hidden">
                <Image
                  src="/images/immigration-consultants.jpg"
                  alt="Verified immigration consultants reviewing client portfolios"
                  fill
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5 space-y-1.5">
                <h3 className="font-serif text-xl font-bold text-gold">KYC-Verified Consultants</h3>
                <p className="text-xs text-ivory/80 leading-relaxed">
                  Every listed immigration partner passes business registration and regulatory license checks before marketplace activation.
                </p>
              </div>
            </div>

            <div className="group overflow-hidden rounded-2xl border border-gold/25 bg-royal/40">
              <div className="relative h-48 w-full overflow-hidden">
                <Image
                  src="/images/passport-advisory.jpg"
                  alt="Encrypted passport vault and travel documentation advisory"
                  fill
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5 space-y-1.5">
                <h3 className="font-serif text-xl font-bold text-gold">Encrypted Passport Vault</h3>
                <p className="text-xs text-ivory/80 leading-relaxed">
                  AES-256-GCM encrypted private document storage with time-limited signed URLs and immutable access audit trails.
                </p>
              </div>
            </div>

            <div className="group overflow-hidden rounded-2xl border border-gold/25 bg-royal/40">
              <div className="relative h-48 w-full overflow-hidden">
                <Image
                  src="/images/global-skyline.jpg"
                  alt="International financial skylines across 197 destinations"
                  fill
                  sizes="(max-width: 1024px) 100vw, 33vw"
                  className="object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5 space-y-1.5">
                <h3 className="font-serif text-xl font-bold text-gold">197 Global Destinations</h3>
                <p className="text-xs text-ivory/80 leading-relaxed">
                  Verified fee disclosures, official government portal links, and real-time case milestones from submission to decision.
                </p>
              </div>
            </div>
          </div>

          {/* Eligibility Banner */}
          <div className="rounded-3xl border border-gold/30 bg-gradient-to-r from-royal to-midnight p-8 sm:p-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold">
                <Compass className="h-4 w-4" />
                Immigration Eligibility Questionnaire
              </div>
              <h3 className="font-serif text-2xl sm:text-3xl font-bold text-white">
                Check Your Recommended Visa Pathways & Required Documents
              </h3>
              <p className="text-sm text-ivory/80">
                Answer a quick structured assessment to discover suitable countries, visa categories,
                and matched verified agents.
              </p>
            </div>
            <Link
              href="/eligibility"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3.5 text-sm font-bold text-midnight hover:bg-gold-light transition shrink-0"
            >
              Start Eligibility Check <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Agent Subscription Plans */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <GsapScrollReveal>
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
              Consultancy Partners
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold text-midnight sm:text-4xl">
              Agent Yearly Subscription Packages
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Transparent annual plans for verified immigration consultancies. All package limits and
              taxes are dynamically configured by administration.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {data.packages.map((pkg) => {
              const features = String(pkg.features_concat || '')
                .split('||')
                .filter(Boolean);
              const isPro = Boolean(pkg.is_featured_listing && !pkg.is_priority_listing);
              return (
                <div
                  key={pkg.id}
                  className={`rounded-2xl p-7 flex flex-col justify-between ${
                    isPro
                      ? 'bg-midnight text-white border-2 border-gold shadow-xl'
                      : 'bg-white border border-royal/15 text-charcoal shadow-sm'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif text-2xl font-bold">{pkg.name}</h3>
                      {pkg.is_priority_listing ? (
                        <span className="rounded-full bg-gold/20 px-3 py-1 text-xs font-bold text-gold">
                          Priority
                        </span>
                      ) : null}
                    </div>
                    <p className={`mt-1 text-xs ${isPro ? 'text-ivory/75' : 'text-slate-500'}`}>
                      {pkg.tagline}
                    </p>
                    <div className="mt-6 flex items-baseline gap-1">
                      <span className="font-serif text-4xl font-bold text-gold">
                        {formatCurrency(pkg.price, pkg.currency)}
                      </span>
                      <span className={`text-xs ${isPro ? 'text-ivory/70' : 'text-slate-500'}`}>
                        / {pkg.duration_days} days
                      </span>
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
                      isPro
                        ? 'bg-gold text-midnight hover:bg-gold-light'
                        : 'bg-midnight text-white hover:bg-royal'
                    }`}
                  >
                    Partner With Border
                  </Link>
                </div>
              );
            })}
          </div>
        </GsapScrollReveal>
      </section>

      {/* Verified Testimonials (Only real verified records) */}
      {data.testimonials.length > 0 && (
        <section className="bg-white border-y border-royal/10 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
                Verified Client Outcomes
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-midnight">
                Customer Success Stories
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.testimonials.map((t) => (
                <div key={t.id} className="rounded-2xl border border-royal/10 bg-ivory/60 p-6">
                  <div className="flex gap-1 text-gold mb-3">
                    {Array.from({ length: Number(t.rating || 5) }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-gold" />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed text-charcoal">“{t.quote}”</p>
                  <div className="mt-4 pt-4 border-t border-royal/10 text-xs">
                    <div className="font-bold text-midnight">{t.customer_name}</div>
                    <div className="text-slate-500">
                      {t.destination_country} • {t.visa_type}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Latest Updates + FAQs + Consultation Form */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-16">
        {data.blogs.length > 0 && (
          <div>
            <div className="flex items-end justify-between mb-8">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
                  Policy Briefings
                </p>
                <h2 className="mt-2 font-serif text-3xl font-bold text-midnight">
                  Latest Immigration Updates
                </h2>
              </div>
              <Link href="/blogs" className="text-sm font-semibold text-royal hover:text-gold">
                All Articles →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {data.blogs.map((b) => (
                <Link
                  key={b.slug}
                  href={`/blogs/${b.slug}`}
                  className="luxury-card rounded-2xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gold">
                      {b.category_name || b.post_type}
                    </span>
                    <h3 className="mt-2 font-serif text-lg font-bold text-midnight">{b.title}</h3>
                    <p className="mt-2 text-xs text-slate-600 line-clamp-3">{b.excerpt}</p>
                  </div>
                  <span className="mt-4 text-xs font-semibold text-royal">Read Briefing →</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
              Governance & Clarity
            </p>
            <h2 className="font-serif text-3xl font-bold text-midnight">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3 pt-2">
              {data.faqs.map((faq) => (
                <details
                  key={faq.id}
                  className="rounded-2xl border border-royal/10 bg-white p-4 group"
                >
                  <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-midnight">
                    <span className="flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-gold shrink-0" />
                      {faq.question}
                    </span>
                  </summary>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600 pl-6">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-3xl border border-royal/15 bg-white p-6 sm:p-8 shadow-sm">
            <div className="mb-6">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold">
                <Lock className="h-3.5 w-3.5" />
                Confidential Advisory Desk
              </div>
              <h2 className="mt-1 font-serif text-3xl font-bold text-midnight">
                Book a Verified Consultation
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Submit your enquiry directly to our CRM. We prevent duplicate spam and route your
                request only to verified partners.
              </p>
            </div>
            <LeadEnquiryForm
              source="homepage"
              countries={data.popularCountries.map((c) => ({ id: Number(c.id), name: String(c.name) }))}
              visaCategories={data.visaCategories.map((v) => ({ id: Number(v.id), name: String(v.name) }))}
            />
          </div>
        </div>
      </section>
    </>
  );
}
