import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { TopProgressBar } from '@/components/TopProgressBar';
import { TranslateCrashGuard } from '@/components/TranslateCrashGuard';
import './globals.css';

export const metadata: Metadata = {
  title: 'StepFlow - Dokumentasi & Pelatihan Tim Otomatis',
  description: 'Ekstensi dan platform dokumentasi langkah demi langkah berbasis web untuk tim Kanmo.',
  authors: [{ name: 'Ridho Fisabilillah' }],
  creator: 'Ridho Fisabilillah',
  icons: {
    icon: '/icon.png',
    shortcut: '/favicon.ico',
    apple: '/icon.png'
  }
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icon.png" sizes="any" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var sess = sessionStorage.getItem('stepflow_session_lang');
                if (sess !== 'id') {
                  sessionStorage.setItem('stepflow_session_lang', 'en');
                  document.documentElement.classList.add('page-translating');
                  document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
                  var d = window.location.hostname;
                  if (d && d !== 'localhost' && d !== '127.0.0.1') {
                    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=' + d + ';';
                    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.' + d + ';';
                  }
                  document.cookie = 'googtrans=/id/en; path=/;';
                  if (d && d !== 'localhost' && d !== '127.0.0.1') {
                    document.cookie = 'googtrans=/id/en; path=/; domain=' + d + ';';
                    document.cookie = 'googtrans=/id/en; path=/; domain=.' + d + ';';
                  }
                }
              } catch(e) {}
            `
          }}
        />
      </head>
      <body className="antialiased" suppressHydrationWarning>
        <TranslateCrashGuard />
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}

