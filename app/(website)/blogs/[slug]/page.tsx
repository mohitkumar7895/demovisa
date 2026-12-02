import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { RowDataPacket } from 'mysql2/promise';
import { queryOne } from '@/lib/db';
import { sanitizeRichHtml } from '@/lib/services/sanitize';
import { formatDateUTC } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const b = await queryOne<RowDataPacket>(
    "SELECT title, seo_title, excerpt, seo_description FROM blogs WHERE slug = ? AND status = 'published' LIMIT 1",
    [slug]
  ).catch(() => null);
  if (!b) return { title: 'Article Not Found' };
  return {
    title: String(b.seo_title || b.title),
    description: String(b.seo_description || b.excerpt || ''),
  };
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const blog = await queryOne<RowDataPacket>(
    `SELECT b.*, bc.name AS category_name, u.full_name AS author_name
     FROM blogs b
     LEFT JOIN blog_categories bc ON bc.id = b.category_id
     LEFT JOIN users u ON u.id = b.author_user_id
     WHERE b.slug = ? AND b.status = 'published' LIMIT 1`,
    [slug]
  ).catch(() => null);
  if (!blog) notFound();

  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: blog.title,
    datePublished: blog.published_at,
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      <Link href="/blogs" className="text-xs font-semibold text-royal hover:text-gold">
        ← Back to Articles
      </Link>
      <h1 className="font-serif text-4xl font-bold text-midnight">{blog.title}</h1>
      <div className="text-xs text-slate-500">
        {blog.category_name || 'Immigration Briefing'} • Published {formatDateUTC(blog.published_at)}
      </div>
      <article
        className="rounded-3xl border border-royal/10 bg-white p-6 sm:p-10 [&_p]:mb-4 [&_p]:text-sm [&_p]:leading-relaxed [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-2"
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(String(blog.content_html || '')) }}
      />
    </div>
  );
}
