import React from 'react';
import Link from 'next/link';
import { WifiOff } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-midnight text-white px-4">
      <div className="max-w-md text-center space-y-4">
        <WifiOff className="mx-auto h-12 w-12 text-gold" />
        <h1 className="font-serif text-3xl font-bold">You Are Offline</h1>
        <p className="text-sm text-ivory/75">
          Private passport vaults, payments, and dashboards require an active encrypted connection.
        </p>
        <Link
          href="/"
          className="inline-block rounded-xl bg-gold px-5 py-2.5 text-sm font-bold text-midnight"
        >
          Retry Home
        </Link>
      </div>
    </div>
  );
}
