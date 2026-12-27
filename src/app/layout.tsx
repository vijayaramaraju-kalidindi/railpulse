import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import 'maplibre-gl/dist/maplibre-gl.css';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RailPulse — Live Indian Railways Radar & 3D Explorer',
  description:
    'Interactive live map of Indian Railways with real-time simulated positions, Vande Bharat & Rajdhani corridors, station departure boards, Nearby radar, Ask the Map, Rail Passport, and Ride 3D.',
  keywords: [
    'Indian Railways',
    'train radar',
    'live train map India',
    'Vande Bharat tracker',
    'station departure board',
    '3D train ride',
  ],
  openGraph: {
    title: 'RailPulse — Live Indian Railways Radar & 3D Explorer',
    description:
      'Explore live Indian Railways corridors, station boards, nearby passing trains, and Ride 3D across India.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#eef5fa' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1220' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased selection:bg-blue-500/20">
        {children}
      </body>
    </html>
  );
}
