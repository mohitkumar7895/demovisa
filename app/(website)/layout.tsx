import React from 'react';
import { SiteHeader } from '@/components/website/SiteHeader';
import { SiteFooter } from '@/components/website/SiteFooter';
import {
  getNavigationMenus,
  getPublicSettings,
  getCountriesCatalog,
} from '@/lib/repositories/public-catalog';
import { query } from '@/lib/db';
import { RowDataPacket } from 'mysql2/promise';

export const dynamic = 'force-dynamic';

export default async function WebsiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, menus, countriesData, visaCats] = await Promise.all([
    getPublicSettings(),
    getNavigationMenus(),
    getCountriesCatalog({ destinationType: 'popular', limit: 6 }).catch(() => ({ items: [] })),
    query<RowDataPacket[]>(
      'SELECT slug, name FROM visa_categories WHERE is_active = 1 ORDER BY display_order ASC LIMIT 6'
    ).catch(() => []),
  ]);

  const headerNav = menus
    .filter((m) => m.location === 'header')
    .map((m) => ({
      id: Number(m.id),
      label: String(m.label),
      href: String(m.href),
    }));

  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <SiteHeader
        siteName={settings.site_name || 'BORDER'}
        logoUrl={settings.logo_url || '/images/border-logo.svg'}
        navItems={headerNav}
      />
      <main id="main-content" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <SiteFooter
        settings={settings}
        popularCountries={countriesData.items.map((c) => ({
          slug: String(c.slug),
          name: String(c.name),
        }))}
        visaCategories={visaCats.map((v) => ({
          slug: String(v.slug),
          name: String(v.name),
        }))}
      />
    </div>
  );
}
