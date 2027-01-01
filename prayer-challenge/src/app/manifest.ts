import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '100 Days Prayer Consistency Challenge', short_name: '100 Days', id: '/', start_url: '/home', display: 'standalone',
    description: 'A personal journey towards consistency in prayer.', background_color: '#f9f5eb', theme_color: '#0a5b3a',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
