'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, ArrowRight, Users, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { CONTINENT_FILTERS } from '@/lib/constants';
import { CountryFlag } from '@/components/shared/CountryFlag';

interface CountryCardItem {
  id: number;
  iso_code: string;
  slug: string;
  name: string;
  continent: string;
  capital: string | null;
  short_description: string | null;
  visa_service_count: number;
  active_agent_count: number;
  is_popular: number;
}

export function CountriesCatalogClient({
  initialItems,
  initialTotal,
  initialTotalPages,
}: {
  initialItems: CountryCardItem[];
  initialTotal: number;
  initialTotalPages: number;
}) {
  const [items, setItems] = useState<CountryCardItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [continent, setContinent] = useState('All');
  const [destFilter, setDestFilter] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({ page: String(page), limit: '24' });
        if (debouncedSearch) qs.set('search', debouncedSearch);
        if (continent !== 'All') qs.set('continent', continent);
        if (destFilter) qs.set('filter', destFilter);
        const res = await fetch(`/api/countries?${qs.toString()}`);
        if (res.ok && active) {
          const json = await res.json();
          setItems(json.items || []);
          setTotal(json.total || 0);
          setTotalPages(json.totalPages || 1);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [debouncedSearch, continent, destFilter, page]);

  return (
    <div className="space-y-8">
      {/* Search & Filters */}
      <div className="rounded-2xl border border-royal/15 bg-white p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5 relative">
            <label htmlFor="countries-search" className="sr-only">
              Search countries
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              id="countries-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by country name, ISO code, or capital..."
              className="h-11 w-full rounded-xl border border-royal/15 bg-ivory/40 pl-10 pr-4 text-sm focus:border-gold focus:outline-none"
            />
          </div>
          <div className="lg:col-span-7 flex flex-wrap gap-2">
            {[
              { key: '', label: 'All Purposes' },
              { key: 'popular', label: 'Popular Destinations' },
              { key: 'study', label: 'Study Destinations' },
              { key: 'work', label: 'Work Destinations' },
              { key: 'business', label: 'Business Destinations' },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  setDestFilter(f.key);
                  setPage(1);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  destFilter === f.key
                    ? 'bg-midnight text-gold'
                    : 'bg-ivory text-charcoal hover:bg-royal/10'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-royal/10">
          {['All', ...CONTINENT_FILTERS].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setContinent(c);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                continent === c
                  ? 'bg-gold text-midnight font-bold'
                  : 'border border-royal/15 text-slate-700 hover:border-gold'
              }`}
            >
              {c}
            </button>
          ))}
          <span className="ml-auto text-xs font-medium text-slate-500">
            Showing {items.length} of {total} countries
          </span>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-64 rounded-2xl bg-white border border-royal/10 animate-pulse p-5" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-12 text-center">
          <p className="font-serif text-xl font-bold text-midnight">No countries match your filters</p>
          <p className="mt-1 text-sm text-slate-600">Try clearing search terms or continent filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((c) => (
            <div key={c.id} className="luxury-card rounded-2xl overflow-hidden flex flex-col justify-between">
              <div>
                <div className="bg-gradient-to-br from-midnight to-royal p-5 text-white">
                  <div className="flex items-center justify-between mb-3">
                    <CountryFlag isoCode={c.iso_code} name={c.name} />
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-gold">
                      {c.continent}
                    </span>
                  </div>
                  <h2 className="font-serif text-xl font-bold">{c.name}</h2>
                  <p className="text-xs text-ivory/70">Capital: {c.capital || '—'}</p>
                </div>
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-gold" />
                      {c.visa_service_count} Visa Services
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-royal" />
                      {c.active_agent_count} Active Agents
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{c.short_description}</p>
                </div>
              </div>
              <div className="px-5 pb-5">
                <Link
                  href={`/countries/${c.slug}`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-midnight px-4 py-2.5 text-xs font-semibold text-white hover:bg-royal transition"
                >
                  Explore Country
                  <ArrowRight className="h-3.5 w-3.5 text-gold" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-4">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-royal/20 bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>
          <span className="text-xs font-semibold text-midnight">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-xl border border-royal/20 bg-white px-4 py-2 text-xs font-semibold disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
