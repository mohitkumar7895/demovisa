import React from 'react';
import type { Metadata } from 'next';
import { Mail, MapPin, Phone } from 'lucide-react';
import { getPublicSettings } from '@/lib/repositories/public-catalog';
import { LeadEnquiryForm } from '@/components/website/LeadEnquiryForm';
import { query } from '@/lib/db';
import { RowDataPacket } from 'mysql2/promise';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Contact Us' };

export default async function ContactPage() {
  const [settings, countries, visas] = await Promise.all([
    getPublicSettings(),
    query<RowDataPacket[]>('SELECT id, name FROM countries WHERE is_active = 1 ORDER BY is_popular DESC, name ASC LIMIT 40').catch(() => []),
    query<RowDataPacket[]>('SELECT id, name FROM visa_categories WHERE is_active = 1 ORDER BY display_order ASC').catch(() => []),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Global Desk</p>
            <h1 className="mt-2 font-serif text-4xl font-bold text-midnight">Contact Border</h1>
            <p className="mt-3 text-sm text-slate-600">
              Reach our compliance and client advisory desk for immigration pathways, agent
              onboarding, or enterprise inquiries.
            </p>
          </div>
          <div className="rounded-2xl bg-midnight p-6 text-white space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-gold" />
              <span>{settings.contact_email || 'concierge@borderimmigration.com'}</span>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-gold" />
              <span>{settings.contact_phone || '+91 22 4000 9100'}</span>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-gold shrink-0 mt-1" />
              <span>{settings.contact_address || 'Level 18, One Horizon Global Tower'}</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-3xl border border-royal/15 bg-white p-6 sm:p-8 shadow-sm">
          <h2 className="font-serif text-2xl font-bold text-midnight mb-5">Send an Enquiry</h2>
          <LeadEnquiryForm
            source="contact"
            countries={countries.map((c) => ({ id: Number(c.id), name: String(c.name) }))}
            visaCategories={visas.map((v) => ({ id: Number(v.id), name: String(v.name) }))}
          />
        </div>
      </div>
    </div>
  );
}
