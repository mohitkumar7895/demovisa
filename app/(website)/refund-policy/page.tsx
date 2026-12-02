import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/components/website/CmsPageRenderer';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Refund and Cancellation Policy' };

export default function RefundPolicyPage() {
  return (
    <CmsPageRenderer
      slug="refund-policy"
      fallbackTitle="Refund and Cancellation Policy"
      fallbackHtml="<p>Eligible refunds are reviewed and processed through our finance operations team back to the verified payment method.</p>"
    />
  );
}
