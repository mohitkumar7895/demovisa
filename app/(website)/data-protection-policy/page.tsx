import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/components/website/CmsPageRenderer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Data Protection Policy' };

export default function DataProtectionPage() {
  return (
    <CmsPageRenderer
      slug="data-protection-policy"
      fallbackTitle="Data Protection & Erasure Policy"
      fallbackHtml="<p>Customers manage explicit communication consents and may request account deletion / anonymization from their dashboard.</p>"
    />
  );
}
