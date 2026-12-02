import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/components/website/CmsPageRenderer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Terms and Conditions' };

export default function TermsPage() {
  return (
    <CmsPageRenderer
      slug="terms-and-conditions"
      fallbackTitle="Terms and Conditions"
      fallbackHtml="<p>Border operates as a verified immigration consultancy marketplace. Sovereign governments hold sole authority over visa approvals.</p>"
    />
  );
}
