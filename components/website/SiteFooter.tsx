import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Mail, Phone, MapPin, ShieldCheck } from 'lucide-react';
import { CREDIT_LINK } from '@/lib/constants';

export function SiteFooter({
  settings,
  popularCountries = [],
  visaCategories = [],
}: {
  settings: Record<string, string>;
  popularCountries?: Array<{ slug: string; name: string }>;
  visaCategories?: Array<{ slug: string; name: string }>;
}) {
  const siteName = settings.site_name || 'BORDER';
  const footerIntro =
    settings.footer_intro ||
    'Enterprise global immigration consultancy marketplace connecting international applicants with verified, licensed immigration specialists across 197 destinations.';
  const contactEmail = settings.contact_email || 'concierge@borderimmigration.com';
  const contactPhone = settings.contact_phone || '+91 22 4000 9100';
  const contactAddress =
    settings.contact_address || 'Level 18, One Horizon Global Tower, Financial District';
  const copyright =
    settings.footer_copyright ||
    '© 2026 Border Global Immigration Platform. All rights reserved.';

  return (
    <footer className="bg-midnight text-ivory border-t border-gold/25">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-block rounded-xl bg-white px-3 py-1.5">
              <Image
                src={settings.logo_url || '/images/border-logo.svg'}
                alt={`${siteName} logo`}
                width={148}
                height={36}
                className="h-8 w-auto"
              />
            </div>
            <p className="text-sm leading-relaxed text-ivory/75 max-w-md">{footerIntro}</p>
            <div className="space-y-2 text-xs text-ivory/80">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-gold" />
                <span>{contactEmail}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-gold" />
                <span>{contactPhone}</span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-gold shrink-0 mt-0.5" />
                <span>{contactAddress}</span>
              </div>
            </div>
          </div>

          <div>
            <h2 className="font-serif text-lg font-semibold text-gold mb-4">Quick Links</h2>
            <ul className="space-y-2.5 text-sm text-ivory/80">
              <li><Link href="/about" className="hover:text-gold transition">About Us</Link></li>
              <li><Link href="/countries" className="hover:text-gold transition">197 Countries</Link></li>
              <li><Link href="/agents" className="hover:text-gold transition">Find Agents</Link></li>
              <li><Link href="/compare-agents" className="hover:text-gold transition">Compare Agents</Link></li>
              <li><Link href="/eligibility" className="hover:text-gold transition">Eligibility Check</Link></li>
              <li><Link href="/track-application" className="hover:text-gold transition">Track Application</Link></li>
              <li><Link href="/pricing" className="hover:text-gold transition">Agent Packages</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="font-serif text-lg font-semibold text-gold mb-4">Popular Destinations</h2>
            <ul className="space-y-2.5 text-sm text-ivory/80">
              {(popularCountries.length > 0
                ? popularCountries.slice(0, 6)
                : [
                    { slug: 'canada', name: 'Canada' },
                    { slug: 'united-states', name: 'United States' },
                    { slug: 'united-kingdom', name: 'United Kingdom' },
                    { slug: 'australia', name: 'Australia' },
                    { slug: 'germany', name: 'Germany' },
                    { slug: 'united-arab-emirates', name: 'United Arab Emirates' },
                  ]
              ).map((c) => (
                <li key={c.slug}>
                  <Link href={`/countries/${c.slug}`} className="hover:text-gold transition">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-serif text-lg font-semibold text-gold mb-4">Visa & Governance</h2>
            <ul className="space-y-2.5 text-sm text-ivory/80">
              {(visaCategories.length > 0
                ? visaCategories.slice(0, 4)
                : [
                    { slug: 'student-visa', name: 'Student Visa' },
                    { slug: 'work-visa', name: 'Work Visa' },
                    { slug: 'skilled-migration', name: 'Skilled Migration' },
                    { slug: 'investor-visa', name: 'Investor Visa' },
                  ]
              ).map((v) => (
                <li key={v.slug}>
                  <Link href={`/visa-services/${v.slug}`} className="hover:text-gold transition">
                    {v.name}
                  </Link>
                </li>
              ))}
              <li className="pt-2 border-t border-white/10">
                <Link href="/privacy-policy" className="hover:text-gold transition">Privacy Policy</Link>
              </li>
              <li><Link href="/terms-and-conditions" className="hover:text-gold transition">Terms & Conditions</Link></li>
              <li><Link href="/refund-policy" className="hover:text-gold transition">Refund Policy</Link></li>
              <li><Link href="/disclaimer" className="hover:text-gold transition">Disclaimer</Link></li>
              <li><Link href="/data-protection-policy" className="hover:text-gold transition">Data Protection</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/15 pt-8 sm:flex-row sm:items-center sm:justify-between text-xs text-ivory/70">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-gold" />
            <span>{copyright}</span>
          </div>
          <div>
            Website Design and Development by{' '}
            <a
              href={CREDIT_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-gold hover:underline"
            >
              https://provisioningtech.com/
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
