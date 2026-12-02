import React from 'react';

function isoToRegionalEmoji(iso: string): string {
  const clean = iso.trim().toUpperCase();
  if (clean.length !== 2) return '🌐';
  const base = 127397;
  return String.fromCodePoint(clean.charCodeAt(0) + base, clean.charCodeAt(1) + base);
}

export function CountryFlag({
  isoCode,
  name,
  size = 'md',
}: {
  isoCode: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'h-6 w-8 text-sm',
    md: 'h-8 w-11 text-lg',
    lg: 'h-12 w-16 text-2xl',
  };

  return (
    <span
      role="img"
      aria-label={`${name} flag`}
      className={`inline-flex items-center justify-center rounded-md border border-royal/15 bg-gradient-to-br from-ivory to-white shadow-xs select-none ${sizes[size]}`}
      title={`${name} (${isoCode})`}
    >
      <span aria-hidden="true">{isoToRegionalEmoji(isoCode)}</span>
    </span>
  );
}
