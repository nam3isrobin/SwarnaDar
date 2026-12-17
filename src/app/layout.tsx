import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Cormorant_Garamond,
  Plus_Jakarta_Sans,
  Noto_Sans_Devanagari,
  JetBrains_Mono,
} from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from 'next-intl/server';
import { BullionProvider } from '@/components/BullionContext';
import { LiveTickerRibbon } from '@/components/LiveTickerRibbon';
import { HeaderControls } from '@/components/HeaderControls';
import { AlertPoller } from '@/components/AlertPoller';
import { Navbar } from '@/components/Navbar';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-cormorant',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-devanagari',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
});

export const metadata: Metadata = {
  title: 'SwarnaDar (स्वर्णदर) — Indian Gold & Silver Price Tracker',
  description:
    'Live 24K, 22K & 18K gold and silver bullion rates across 39 Indian cities (all 28 states & 8 UTs) with jewellery bill & old-gold exchange calculator.',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();
  const t = await getTranslations();

  return (
    <html
      lang={locale}
      className={`${cormorant.variable} ${jakarta.variable} ${devanagari.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ivory-50 text-maroon-950 font-sans">
        <NextIntlClientProvider messages={messages}>
          <BullionProvider>
            {/* Heritage Maroon & Antique Gold Top Navbar */}
            <Navbar
              labels={{
                appName: t('app.name'),
                appNativeName: t('app.nativeName'),
                appTagline: t('app.tagline'),
                dashboard: t('nav.dashboard'),
                calculator: t('nav.calculator'),
                portfolio: t('nav.portfolio'),
                dutyBadge: t('nav.dutyBadge'),
                openMenu: locale === 'hi' ? 'नेविगेशन मेनू खोलें' : 'Open navigation menu',
                closeMenu: locale === 'hi' ? 'नेविगेशन मेनू बंद करें' : 'Close navigation menu',
              }}
            />

            <LiveTickerRibbon />
            <HeaderControls />

            <main className="flex-1">{children}</main>

            <AlertPoller />

            <footer className="bg-maroon-950 text-ivory-200/80 border-t border-gold-500/30 mt-12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-3">
                <p className="text-xs leading-relaxed text-ivory-200/75 max-w-4xl">
                  {t('footer.disclaimer')}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-maroon-700/40 text-xs text-gold-300/80">
                  <span>{t('footer.madeForIndia')}</span>
                  <div className="flex items-center gap-4">
                    <Link href="/" className="py-2 inline-block hover:text-gold-100">
                      {t('nav.dashboard')}
                    </Link>
                    <Link href="/calculator" className="py-2 inline-block hover:text-gold-100">
                      {t('nav.calculator')}
                    </Link>
                    <Link href="/portfolio" className="py-2 inline-block hover:text-gold-100">
                      {t('nav.portfolio')}
                    </Link>
                  </div>
                </div>
              </div>
            </footer>
          </BullionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
