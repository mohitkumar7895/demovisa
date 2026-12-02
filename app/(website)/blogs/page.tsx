import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { RowDataPacket } from 'mysql2/promise';
import { query } from '@/lib/db';
import { formatDateUTC } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Immigration Blogs & Insights' };

export default async function BlogsPage() {
  const blogs = await query<RowDataPacket[]>(
    `SELECT b.*, bc.name AS category_name FROM blogs b
     LEFT JOIN blog_categories bc ON bc.id = b.category_id
     WHERE b.status = 'published' AND b.post_type = 'blog'
     ORDER BY b.published_at DESC, b.id DESC`
  ).catch(() => []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Editorial Briefings</p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-midnight">Immigration Insights & Guides</h1>
      </div>

      {blogs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-royal/25 bg-white p-12 text-center text-sm text-slate-600">
          No published blog articles yet. Content Managers can publish rich articles from the Admin CMS.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {blogs.map((b) => (
            <Link key={b.slug} href={`/blogs/${b.slug}`} className="luxury-card rounded-2xl p-6 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-gold">
                {b.category_name || 'Advisory'} • {formatDateUTC(b.published_at)}
              </div>
              <h2 className="font-serif text-2xl font-bold text-midnight">{b.title}</h2>
              <p className="text-sm text-slate-600 line-clamp-3">{b.excerpt}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
