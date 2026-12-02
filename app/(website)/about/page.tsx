import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/components/website/CmsPageRenderer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'About Us' };

export default function AboutPage() {
  return (
    <CmsPageRenderer
      slug="about"
      fallbackTitle="About Border Global Immigration"
      fallbackHtml="<p>Border connects international applicants with verified, licensed immigration specialists across 197 destinations.</p>"
    />
  );
}
