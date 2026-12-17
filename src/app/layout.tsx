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
import { Calculator, Coins, Landmark, ShieldCheck } from 'lucide-react';
import { BullionProvider } from '@/components/BullionContext';
import { LiveTickerRibbon } from '@/components/LiveTickerRibbon';
import { HeaderControls } from '@/components/HeaderControls';
import { AlertPoller } from '@/components/AlertPoller';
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
    'Live 24K, 22K & 18K gold and silver bullion rates across 15 Indian cities with jewellery bill & old-gold exchange calculator.',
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
            <header className="bg-maroon-900 text-ivory-50 border-b border-gold-500/40">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                <Link href="/" className="flex items-center gap-3 group">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-gold-300 via-gold-500 to-gold-600 text-maroon-950 flex items-center justify-center shadow-md font-display font-bold text-lg">
                    स्व
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-gold-100 group-hover:text-gold-300 transition-colors">
                        {t('app.name')}
                      </span>
                      <span className="text-xs text-gold-300/80 hidden sm:inline">
                        {t('app.nativeName')}
                      </span>
                    </div>
                    <p className="text-[11px] text-ivory-200/80 hidden md:block">
                      {t('app.tagline')}
                    </p>
                  </div>
                </Link>

                <nav className="flex items-center gap-1 sm:gap-2">
                  <Link
                    href="/"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-ivory-100 hover:bg-maroon-700/70 hover:text-gold-100 transition-colors"
                  >
                    <Coins className="w-4 h-4 text-gold-300" />
                    <span>{t('nav.dashboard')}</span>
                  </Link>
                  <Link
                    href="/calculator"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-ivory-100 hover:bg-maroon-700/70 hover:text-gold-100 transition-colors"
                  >
                    <Calculator className="w-4 h-4 text-gold-300" />
                    <span>{t('nav.calculator')}</span>
                  </Link>
                  <Link
                    href="/portfolio"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-ivory-100 hover:bg-maroon-700/70 hover:text-gold-100 transition-colors"
                  >
                    <Landmark className="w-4 h-4 text-gold-300" />
                    <span>{t('nav.portfolio')}</span>
                  </Link>
                  <span className="hidden lg:inline-flex items-center gap-1 ml-2 px-2.5 py-1 rounded-full bg-maroon-950/70 border border-gold-500/30 text-[11px] text-gold-300">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {t('nav.dutyBadge')}
                  </span>
                </nav>
              </div>
            </header>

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
                    <Link href="/" className="hover:text-gold-100">
                      {t('nav.dashboard')}
                    </Link>
                    <Link href="/calculator" className="hover:text-gold-100">
                      {t('nav.calculator')}
                    </Link>
                    <Link href="/portfolio" className="hover:text-gold-100">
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
