import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { TopProgressBar } from '@/components/TopProgressBar';
import { TranslateCrashGuard } from '@/components/TranslateCrashGuard';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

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
                var isEditPage = window.location.pathname.endsWith('/edit');
                document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
                var d = window.location.hostname;
                if (d && d !== 'localhost' && d !== '127.0.0.1') {
                  document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=' + d + ';';
                  document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.' + d + ';';
                }
                if (!isEditPage) {
                  var sess = sessionStorage.getItem('stepflow_session_lang');
                  var targetLang = (sess === 'id') ? 'id' : 'en';
                  if (sess !== 'id' && sess !== 'en') {
                    sessionStorage.setItem('stepflow_session_lang', 'en');
                  }
                  document.documentElement.classList.add('page-translating');
                  document.cookie = 'googtrans=' + (targetLang === 'id' ? '/en/id' : '/id/en') + '; path=/; SameSite=Lax';
                }
              } catch(e) {}
            `
          }}
        />
      </head>
      <body className={`${plusJakarta.className} ${plusJakarta.variable} antialiased bg-slate-50 text-slate-900`} suppressHydrationWarning>
        <TranslateCrashGuard />
        <Suspense fallback={null}>
          <TopProgressBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}

