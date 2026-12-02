import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/components/website/CmsPageRenderer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Disclaimer' };

export default function DisclaimerPage() {
  return (
    <CmsPageRenderer
      slug="disclaimer"
      fallbackTitle="Regulatory Disclaimer"
      fallbackHtml="<p>Border is not a government embassy. Automated OCR and manual reviews do not replace sovereign government verification.</p>"
    />
  );
}
