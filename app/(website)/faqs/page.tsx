import React from 'react';
import type { Metadata } from 'next';
import { RowDataPacket } from 'mysql2/promise';
import { CheckCircle2 } from 'lucide-react';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Frequently Asked Questions' };

export default async function FaqsPage() {
  const faqs = await query<RowDataPacket[]>(
    'SELECT * FROM faqs WHERE is_active = 1 ORDER BY scope, display_order ASC'
  ).catch(() => []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Help & Governance</p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-midnight">Frequently Asked Questions</h1>
      </div>
      <div className="space-y-4">
        {faqs.map((faq) => (
          <div key={faq.id} className="rounded-2xl border border-royal/15 bg-white p-6">
            <h2 className="font-serif text-xl font-bold text-midnight flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-gold shrink-0" />
              {faq.question}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 pl-7">{faq.answer}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
