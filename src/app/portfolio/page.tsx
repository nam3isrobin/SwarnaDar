import { getTranslations } from 'next-intl/server';
import { ShieldCheck } from 'lucide-react';
import { AlertManager } from '@/components/AlertManager';
import { PortfolioManager } from '@/components/PortfolioManager';

export default async function PortfolioPage() {
  const t = await getTranslations();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Locker & Alerts Header */}
      <section className="rounded-3xl bg-gradient-to-br from-maroon-900 via-maroon-900 to-maroon-950 text-ivory-50 p-6 sm:p-8 border border-gold-500/40 shadow-md">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-gold-500/20 border border-gold-300/40 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-gold-300" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-gold-100">
              {t('nav.portfolio')}
            </h1>
            <p className="text-xs sm:text-sm text-ivory-200/90 max-w-3xl">
              {t('portfolio.subtitle')}
            </p>
          </div>
        </div>
      </section>

      {/* Personal Gold Locker */}
      <PortfolioManager hideHeader />

      {/* Target Price Alerts */}
      <AlertManager />
    </div>
  );
}
