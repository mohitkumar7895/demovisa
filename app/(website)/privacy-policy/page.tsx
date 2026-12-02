import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/components/website/CmsPageRenderer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Privacy Policy' };

export default function PrivacyPolicyPage() {
  return (
    <CmsPageRenderer
      slug="privacy-policy"
      fallbackTitle="Privacy Policy"
      fallbackHtml="<p>Sensitive passport documents are stored encrypted in private storage and accessed via time-limited signed URLs.</p>"
    />
  );
}
