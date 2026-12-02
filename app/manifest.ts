import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BORDER — Global Immigration & Visa Management Platform',
    short_name: 'BORDER',
    description:
      'Connect with verified immigration consultants across 197 destinations, manage visa applications, and verify documents securely.',
    start_url: '/',
    display: 'standalone',
    background_color: '#071426',
    theme_color: '#071426',
    icons: [
      {
        src: '/icons/icon-192.svg',
        sizes: '192x192',
        type: 'image/svg+xml',
      },
      {
        src: '/icons/icon-512.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
      },
    ],
  };
}
