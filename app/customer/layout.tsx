import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Customer Dashboard',
  robots: { index: false, follow: false },
};

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
