'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, ArrowRight, Globe2, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AnimatedCounter } from '@/components/animations/AnimatedCounter';
import { MagneticButton } from '@/components/animations/MagneticButton';

const GlobalGlobe = dynamic(
  () => import('@/components/animations/GlobalGlobe').then((m) => m.GlobalGlobe),
  {
    ssr: false,
    loading: () => (
      <div className="h-[340px] sm:h-[440px] flex items-center justify-center">
        <div className="h-56 w-56 rounded-full border border-gold/30 bg-royal/40 animate-pulse" />
      </div>
    ),
  }
);

export function HeroSection({
  heading,
  subheading,
  badgeText,
  stats,
  popularCountries,
  visaCategories,
}: {
  heading: string;
  subheading: string;
  badgeText: string;
  stats: {
    totalCountries: number;
    verifiedAgents: number;
    visaCategories: number;
    totalApplications: number;
  };
  popularCountries: Array<{ slug: string; name: string }>;
  visaCategories: Array<{ slug: string; name: string }>;
}) {
  const router = useRouter();
  const [countryQuery, setCountryQuery] = useState('');
  const [visaSlug, setVisaSlug] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (countryQuery.trim()) qs.set('search', countryQuery.trim());
    if (visaSlug) qs.set('visa', visaSlug);
    if (countryQuery.trim() && !visaSlug) {
      router.push(`/countries?${qs.toString()}`);
    } else if (visaSlug) {
      router.push(`/agents?${qs.toString()}`);
    } else {
      router.push('/countries');
    }
  };

  return (
    <section className="relative overflow-hidden bg-midnight text-white">
      {/* Luxury Airport Terminal Backdrop */}
      <Image
        src="/images/luxury-airport.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover opacity-20 mix-blend-luminosity pointer-events-none"
      />
      {/* Luxury ambient background glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(201,168,106,0.18),_transparent_55%),linear-gradient(120deg,_rgba(7,20,38,0.92)_35%,_rgba(16,43,78,0.78)_100%)]"
      />

      <div className="relative mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-royal/70 px-4 py-1.5 text-xs font-semibold tracking-wide text-gold">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{badgeText}</span>
            </div>

            <h1 className="font-serif text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              {heading}
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-ivory/80 sm:text-lg">
              {subheading}
            </p>

            {/* Quick Country & Visa Search Bar */}
            <form
              onSubmit={handleSearch}
              className="luxury-glass rounded-2xl p-3 sm:p-4 shadow-2xl space-y-3"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-5 relative">
                  <label htmlFor="hero-country-search" className="sr-only">
                    Search destination country
                  </label>
                  <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gold" />
                  <input
                    id="hero-country-search"
                    type="text"
                    value={countryQuery}
                    onChange={(e) => setCountryQuery(e.target.value)}
                    placeholder="Search country (e.g. Canada, Germany)..."
                    className="h-11 w-full rounded-xl border border-white/15 bg-midnight/75 pl-10 pr-3 text-sm text-white placeholder:text-ivory/50 focus:border-gold focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label htmlFor="hero-visa-select" className="sr-only">
                    Select visa category
                  </label>
                  <select
                    id="hero-visa-select"
                    value={visaSlug}
                    onChange={(e) => setVisaSlug(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/15 bg-midnight/75 px-3 text-sm text-white focus:border-gold focus:outline-none"
                  >
                    <option value="">All Visa Categories</option>
                    {visaCategories.map((v) => (
                      <option key={v.slug} value={v.slug}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <Button type="submit" variant="gold" className="h-11 w-full">
                    Explore
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {popularCountries.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  <span className="text-ivory/60">Suggested:</span>
                  {popularCountries.slice(0, 5).map((c) => (
                    <Link
                      key={c.slug}
                      href={`/countries/${c.slug}`}
                      className="rounded-full border border-gold/25 bg-midnight/60 px-2.5 py-1 text-ivory/90 hover:border-gold hover:text-gold transition"
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              )}
            </form>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3.5">
              <MagneticButton>
                <Link
                  href="/countries"
                  className="inline-flex items-center gap-2 rounded-xl bg-gold px-6 py-3.5 text-sm font-bold text-midnight hover:bg-gold-light transition shadow-lg shadow-gold/25"
                >
                  <Globe2 className="h-4 w-4" />
                  Explore Countries
                </Link>
              </MagneticButton>
              <Link
                href="/agents"
                className="inline-flex items-center gap-2 rounded-xl border border-gold/40 bg-royal/70 px-5 py-3.5 text-sm font-semibold text-white hover:bg-royal transition"
              >
                <ShieldCheck className="h-4 w-4 text-gold" />
                Find an Agent
              </Link>
              <Link
                href="/apply"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3.5 text-sm font-semibold text-ivory hover:border-gold hover:text-gold transition"
              >
                Apply for Visa
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Real Database Counters */}
            <div className="grid grid-cols-2 gap-6 border-t border-white/15 pt-6 sm:grid-cols-4">
              <AnimatedCounter value={stats.totalCountries} label="Configured Countries" />
              <AnimatedCounter value={stats.verifiedAgents} label="Verified Active Agents" />
              <AnimatedCounter value={stats.visaCategories} label="Visa Categories" />
              <AnimatedCounter value={stats.totalApplications} label="Managed Applications" />
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <GlobalGlobe />
            <div className="mt-2 text-center text-xs text-ivory/60">
              Drag to rotate global immigration corridors • Real-time verified directory
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
