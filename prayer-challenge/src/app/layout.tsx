import type { Metadata, Viewport } from 'next';
import { RegisterServiceWorker } from '@/components/service-worker';
import './globals.css';

// Every page carries a fresh Content Security Policy nonce, so none can be prerendered.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: '100 Days Prayer Consistency Challenge | Al Waseem Foundation', template: '%s | 100 Days Prayer Consistency Challenge' },
  description: 'A personal journey towards consistency in prayer, spiritual discipline and closeness to Allah. Free to join, from Al Waseem Foundation.',
  icons: { icon: '/icons/favicon-64.png', apple: '/icons/apple-180.png' },
  openGraph: { images: ['/icons/icon-512.png'], type: 'website' },
};
export const viewport: Viewport = { themeColor: '#0a5b3a' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <RegisterServiceWorker />
      </body>
    </html>
  );
}
