import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/context/AuthContext';
import { PwaRegistrar } from '@/components/shared/PwaRegistrar';

export const metadata: Metadata = {
  title: {
    default: 'BORDER | Global Immigration & Verified Visa Agent Platform',
    template: '%s | BORDER Global Immigration',
  },
  description:
    'Enterprise global immigration, visa consultancy, and verified agent marketplace connecting international applicants across 197 destinations.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icons/icon-192.svg',
    apple: '/icons/icon-192.svg',
  },
};

export const viewport: Viewport = {
  themeColor: '#071426',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-ivory text-charcoal selection:bg-gold/30 selection:text-midnight">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <AuthProvider>
          <PwaRegistrar />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
