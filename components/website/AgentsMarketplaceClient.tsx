'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Star, Search, Scale, Calendar, ArrowRight } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface AgentRow {
  id: number;
  agent_code: string;
  company_name: string;
  slug: string;
  full_name: string;
  is_verified: number;
  is_featured: number;
  is_priority_listing: number;
  years_experience: number;
  consultation_fee: number;
  currency: string;
  rating_avg: number;
  rating_count: number;
  license_number: string | null;
  issuing_authority: string | null;
  countries_served: string | null;
  visa_services: string | null;
  city: string | null;
  country: string | null;
}

export function AgentsMarketplaceClient({
  countries,
  visaCategories,
  initialCountry = '',
  initialVisa = '',
}: {
  countries: Array<{ slug: string; name: string }>;
  visaCategories: Array<{ slug: string; name: string }>;
  initialCountry?: string;
  initialVisa?: string;
}) {
  const [items, setItems] = useState<AgentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [countrySlug, setCountrySlug] = useState(initialCountry);
  const [visaSlug, setVisaSlug] = useState(initialVisa);
  const [minExp, setMinExp] = useState('');
  const [maxFee, setMaxFee] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [compareIds, setCompareIds] = useState<number[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (countrySlug) qs.set('country', countrySlug);
        if (visaSlug) qs.set('visa', visaSlug);
        if (minExp) qs.set('minExperience', minExp);
        if (maxFee) qs.set('maxFee', maxFee);
        if (onlyAvailable) qs.set('available', '1');
        const res = await fetch(`/api/agents?${qs.toString()}`);
        if (res.ok && active) {
          const json = await res.json();
          setItems(json.items || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [countrySlug, visaSlug, minExp, maxFee, onlyAvailable]);

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  return (
    <div className="space-y-8">
      {/* Filters */}
      <div className="rounded-2xl border border-royal/15 bg-white p-5 shadow-xs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="agent-country" className="block text-xs font-semibold text-midnight mb-1">
              Destination Country
            </label>
            <select
              id="agent-country"
              value={countrySlug}
              onChange={(e) => setCountrySlug(e.target.value)}
              className="h-10 w-full rounded-xl border border-royal/15 bg-ivory/40 px-3 text-sm"
            >
              <option value="">All Countries</option>
              {countries.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="agent-visa" className="block text-xs font-semibold text-midnight mb-1">
              Visa Type
            </label>
            <select
              id="agent-visa"
              value={visaSlug}
              onChange={(e) => setVisaSlug(e.target.value)}
              className="h-10 w-full rounded-xl border border-royal/15 bg-ivory/40 px-3 text-sm"
            >
              <option value="">All Visa Types</option>
              {visaCategories.map((v) => (
                <option key={v.slug} value={v.slug}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="agent-exp" className="block text-xs font-semibold text-midnight mb-1">
              Min Experience (Years)
            </label>
            <select
              id="agent-exp"
              value={minExp}
              onChange={(e) => setMinExp(e.target.value)}
              className="h-10 w-full rounded-xl border border-royal/15 bg-ivory/40 px-3 text-sm"
            >
              <option value="">Any Experience</option>
              <option value="3">3+ Years</option>
              <option value="5">5+ Years</option>
              <option value="10">10+ Years</option>
            </select>
          </div>
          <div>
            <label htmlFor="agent-fee" className="block text-xs font-semibold text-midnight mb-1">
              Max Consultation Fee
            </label>
            <input
              id="agent-fee"
              type="number"
              value={maxFee}
              onChange={(e) => setMaxFee(e.target.value)}
              placeholder="e.g. 5000"
              className="h-10 w-full rounded-xl border border-royal/15 bg-ivory/40 px-3 text-sm"
            />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-xs font-semibold text-midnight cursor-pointer h-10">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="h-4 w-4 accent-midnight"
              />
              Available Now Only
            </label>
          </div>
        </div>
      </div>

      {/* Compare Bar */}
      {compareIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-midnight px-5 py-3 text-white">
          <div className="flex items-center gap-2 text-sm">
            <Scale className="h-4 w-4 text-gold" />
            <span>{compareIds.length} agent(s) selected for side-by-side comparison</span>
          </div>
          <Link
            href={`/compare-agents?ids=${compareIds.join(',')}`}
            className="rounded-xl bg-gold px-4 py-2 text-xs font-bold text-midnight"
          >
            Compare Selected →
          </Link>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-white border border-royal/10 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-12 text-center space-y-3">
          <Search className="mx-auto h-9 w-9 text-gold" />
          <h2 className="font-serif text-2xl font-bold text-midnight">
            No Eligible Agents Match Current Filters
          </h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Only KYC-verified agents with active annual subscriptions appear here. You can still
            submit a visa application and request Admin Assignment.
          </p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              href="/apply"
              className="rounded-xl bg-midnight px-5 py-2.5 text-xs font-semibold text-gold"
            >
              Apply With Admin Assignment
            </Link>
            <Link
              href="/register?role=agent"
              className="rounded-xl border border-royal/20 px-5 py-2.5 text-xs font-semibold text-midnight"
            >
              Register as Partner Agent
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((ag) => (
            <div key={ag.id} className="luxury-card rounded-2xl p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="font-serif text-xl font-bold text-midnight">
                        {ag.company_name}
                      </h2>
                      <BadgeCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    </div>
                    <p className="text-xs text-slate-600">
                      {ag.full_name} {ag.city ? `• ${ag.city}` : ''}
                    </p>
                  </div>
                  {(ag.is_featured || ag.is_priority_listing) ? (
                    <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[11px] font-bold text-midnight">
                      Featured Listing
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-700">
                  <span>{ag.years_experience} yrs exp</span>
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                    {Number(ag.rating_avg || 0).toFixed(1)} ({ag.rating_count})
                  </span>
                </div>

                {ag.license_number && (
                  <p className="text-[11px] text-slate-500">
                    Licence: {ag.license_number} ({ag.issuing_authority})
                  </p>
                )}

                {ag.countries_served && (
                  <p className="text-xs text-slate-600 line-clamp-2">
                    <strong>Countries:</strong> {ag.countries_served}
                  </p>
                )}
                {ag.visa_services && (
                  <p className="text-xs text-slate-600 line-clamp-2">
                    <strong>Services:</strong> {ag.visa_services}
                  </p>
                )}
              </div>

              <div className="space-y-3 border-t border-royal/10 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Consultation Fee</span>
                  <strong className="text-sm text-midnight">
                    {formatCurrency(ag.consultation_fee, ag.currency)}
                  </strong>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={`/agents/${ag.slug}`}
                    className="rounded-xl border border-royal/20 py-2 text-center text-xs font-semibold text-midnight hover:border-gold"
                  >
                    View Profile
                  </Link>
                  <Link
                    href={`/book-consultation?agent=${ag.id}`}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-royal/20 py-2 text-xs font-semibold text-royal hover:bg-royal/5"
                  >
                    <Calendar className="h-3.5 w-3.5" /> Consult
                  </Link>
                </div>
                <div className="flex gap-2">
                  <Link
                    href={`/apply?agent=${ag.id}${countrySlug ? `&country=${countrySlug}` : ''}`}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-midnight py-2.5 text-xs font-bold text-gold hover:bg-royal"
                  >
                    Select Agent <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleCompare(ag.id)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                      compareIds.includes(ag.id)
                        ? 'border-gold bg-gold/20 text-midnight'
                        : 'border-royal/15 text-slate-600'
                    }`}
                  >
                    {compareIds.includes(ag.id) ? 'Added' : 'Compare'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
