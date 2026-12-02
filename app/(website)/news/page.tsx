import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { RowDataPacket } from 'mysql2/promise';
import { query } from '@/lib/db';
import { formatDateUTC } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Immigration News & Policy Updates' };

export default async function NewsPage() {
  const news = await query<RowDataPacket[]>(
    `SELECT * FROM blogs WHERE status = 'published' AND post_type = 'news' ORDER BY published_at DESC`
  ).catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Policy Radar</p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-midnight">Immigration News</h1>
      </div>
      {news.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-10 text-sm text-slate-600">
          No policy news bulletins published yet. Visit <Link href="/blogs" className="font-semibold text-royal underline">Blogs</Link> or manage bulletins from Admin CMS.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {news.map((n) => (
            <Link key={n.slug} href={`/blogs/${n.slug}`} className="luxury-card rounded-2xl p-6 space-y-2">
              <div className="text-xs text-gold font-bold">{formatDateUTC(n.published_at)}</div>
              <h2 className="font-serif text-2xl font-bold text-midnight">{n.title}</h2>
              <p className="text-sm text-slate-600">{n.excerpt}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
