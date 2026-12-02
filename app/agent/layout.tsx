import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Agent Partner Dashboard',
  robots: { index: false, follow: false },
};

export default function AgentLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
