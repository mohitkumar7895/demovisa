import React from 'react';
import { RowDataPacket } from 'mysql2/promise';
import { queryOne } from '@/lib/db';
import { sanitizeRichHtml } from '@/lib/services/sanitize';
import { formatDateUTC } from '@/lib/utils';

export async function CmsPageRenderer({
  slug,
  fallbackTitle,
  fallbackHtml,
}: {
  slug: string;
  fallbackTitle: string;
  fallbackHtml: string;
}) {
  const page = await queryOne<RowDataPacket>(
    "SELECT title, content_html, updated_at FROM website_pages WHERE slug = ? AND status = 'published' LIMIT 1",
    [slug]
  ).catch(() => null);

  const title = page?.title ? String(page.title) : fallbackTitle;
  const safeHtml = sanitizeRichHtml(String(page?.content_html || fallbackHtml));

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
      <div className="border-b border-royal/15 pb-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">
          BORDER Governance & Information
        </p>
        <h1 className="mt-2 font-serif text-4xl font-bold text-midnight">{title}</h1>
        {page?.updated_at && (
          <p className="mt-2 text-xs text-slate-500">
            Last updated: {formatDateUTC(page.updated_at)}
          </p>
        )}
      </div>

      <article
        className="prose prose-slate max-w-none rounded-3xl border border-royal/10 bg-white p-6 sm:p-10 shadow-xs [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-midnight [&_h2]:mt-6 [&_h2]:mb-3 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-slate-700 [&_p]:mb-4"
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    </div>
  );
}
