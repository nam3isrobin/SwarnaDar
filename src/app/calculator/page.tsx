import { getTranslations } from 'next-intl/server';
import { BadgeCheck, Calculator, Percent, RefreshCw } from 'lucide-react';
import { BillCalculator } from '@/components/BillCalculator';

export default async function CalculatorPage() {
  const t = await getTranslations('calculator');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      {/* Studio Header */}
      <section className="rounded-3xl bg-gradient-to-br from-maroon-900 via-maroon-900 to-maroon-950 text-ivory-50 p-6 sm:p-8 border border-gold-500/40 shadow-md">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-gold-500/20 border border-gold-300/40 flex items-center justify-center shrink-0">
            <Calculator className="w-5 h-5 text-gold-300" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-gold-100">
              {t('title')}
            </h1>
            <p className="text-xs sm:text-sm text-ivory-200/90 max-w-3xl">{t('subtitle')}</p>
          </div>
        </div>
      </section>

      {/* Interactive Bill & Old-Gold Exchange Studio */}
      <BillCalculator hideHeader />

      {/* GST, BIS Hallmarking & Old-Gold Exchange Explainers */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-ivory-50 border border-gold-300/70 p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-maroon-900 font-semibold text-sm">
            <Percent className="w-4 h-4 text-saffron-600" />
            <span>{t('gst')}</span>
          </div>
          <p className="text-xs text-maroon-700 leading-relaxed">
            In India, 3% Goods &amp; Services Tax applies to the combined taxable value of gold
            bullion, making charges, wastage, and stone setting — not just the base metal price.
          </p>
        </div>

        <div className="rounded-2xl bg-ivory-50 border border-gold-300/70 p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-maroon-900 font-semibold text-sm">
            <BadgeCheck className="w-4 h-4 text-emerald-700" />
            <span>{t('hallmarking')} (HUID ₹45)</span>
          </div>
          <p className="text-xs text-maroon-700 leading-relaxed">
            Every BIS-hallmarked gold article carries a unique 6-character alphanumeric HUID code
            verifiable in the BIS Care app, with a standard ₹45 per-piece hallmarking charge.
          </p>
        </div>

        <div className="rounded-2xl bg-ivory-50 border border-gold-300/70 p-5 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-maroon-900 font-semibold text-sm">
            <RefreshCw className="w-4 h-4 text-gold-600" />
            <span>{t('oldGoldSection')}</span>
          </div>
          <p className="text-xs text-maroon-700 leading-relaxed">
            When trading in old 22K or 18K ornaments, jewellers typically apply a 1%–3% melting and
            impurity deduction before crediting the net bullion value against your new invoice.
          </p>
        </div>
      </section>
    </div>
  );
}
