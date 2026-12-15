import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pixora',
  description: 'Pixora — Galeri visual bersama dan arsip kronologi momen.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon.jpg?v=2', type: 'image/jpeg' },
    ],
    shortcut: '/icon.jpg?v=2',
    apple: '/icon.jpg?v=2',
  },
  appleWebApp: {
    capable: true,
    title: 'Pixora',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#09090B',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}