'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Globe, Menu, X, ChevronRight, UserCheck, Shield } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '@/lib/constants';
import { useAuth } from '@/lib/context/AuthContext';
import { PwaInstallButton } from '@/components/shared/PwaRegistrar';

export interface NavItem {
  id: number;
  label: string;
  href: string;
}

export function SiteHeader({
  siteName = 'BORDER',
  logoUrl = '/images/border-logo.svg',
  navItems,
}: {
  siteName?: string;
  logoUrl?: string;
  navItems?: NavItem[];
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lang, setLang] = useState('en');
  const { user } = useAuth();

  const links: NavItem[] =
    navItems && navItems.length > 0
      ? navItems
      : [
          { id: 1, label: 'Home', href: '/' },
          { id: 2, label: 'About Us', href: '/about' },
          { id: 3, label: 'Countries', href: '/countries' },
          { id: 4, label: 'Visa Services', href: '/visa-services' },
          { id: 5, label: 'Find Agents', href: '/agents' },
          { id: 6, label: 'Pricing', href: '/pricing' },
          { id: 7, label: 'Blogs', href: '/blogs' },
          { id: 8, label: 'Contact Us', href: '/contact' },
        ];

  const dashboardHref =
    user?.userType === 'staff'
      ? '/admin'
      : user?.userType === 'agent'
      ? '/agent'
      : '/customer';

  return (
    <header className="sticky top-0 z-50 border-b border-gold/20 bg-midnight/95 backdrop-blur-md text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 shrink-0" aria-label={siteName}>
          <div className="rounded-lg bg-white/95 px-2.5 py-1 shadow-xs">
            <Image
              src={logoUrl || '/images/border-logo.svg'}
              alt={`${siteName} logo`}
              width={142}
              height={34}
              priority
              className="h-8 w-auto"
            />
          </div>
        </Link>

        <nav aria-label="Primary" className="hidden xl:flex items-center gap-5 text-sm font-medium">
          {links.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className="text-ivory/85 hover:text-gold transition-colors whitespace-nowrap"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-royal/60 px-2 py-1 text-xs">
            <Globe className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
            <label htmlFor="header-lang" className="sr-only">
              Select language
            </label>
            <select
              id="header-lang"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              className="bg-transparent text-ivory focus:outline-none cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-midnight text-white">
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <PwaInstallButton />

          {user ? (
            <Link
              href={dashboardHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold/40 bg-royal px-3.5 py-2 text-xs font-semibold text-gold hover:bg-gold hover:text-midnight transition"
            >
              <Shield className="h-3.5 w-3.5" />
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login?portal=customer"
                className="rounded-xl border border-white/20 px-3 py-2 text-xs font-medium text-ivory hover:border-gold hover:text-gold transition whitespace-nowrap"
              >
                Customer Login
              </Link>
              <Link
                href="/login?portal=agent"
                className="inline-flex items-center gap-1 rounded-xl border border-white/20 px-3 py-2 text-xs font-medium text-ivory hover:border-gold hover:text-gold transition whitespace-nowrap"
              >
                <UserCheck className="h-3.5 w-3.5 text-gold" />
                Agent Login
              </Link>
            </>
          )}

          <Link
            href="/apply"
            className="inline-flex items-center gap-1 rounded-xl bg-gold px-4 py-2 text-xs font-bold text-midnight hover:bg-gold-light transition shadow-md shadow-gold/20 whitespace-nowrap"
          >
            Apply Now
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((p) => !p)}
          aria-expanded={mobileOpen}
          aria-label="Toggle mobile navigation"
          className="xl:hidden rounded-lg border border-white/20 p-2 text-ivory hover:border-gold cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="xl:hidden border-t border-gold/20 bg-midnight px-4 py-4 space-y-3"
        >
          <div className="grid grid-cols-2 gap-2">
            {links.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm text-ivory/90 hover:bg-royal hover:text-gold"
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
            <Link
              href="/login?portal=customer"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-white/20 px-3 py-2 text-xs font-medium text-ivory"
            >
              Customer Login
            </Link>
            <Link
              href="/login?portal=agent"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-white/20 px-3 py-2 text-xs font-medium text-ivory"
            >
              Agent Login
            </Link>
            <Link
              href="/apply"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg bg-gold px-4 py-2 text-xs font-bold text-midnight"
            >
              Apply Now
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
