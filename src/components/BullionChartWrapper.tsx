'use client';

import dynamic from 'next/dynamic';
import type { BullionChartProps } from '@/components/BullionChart';

const DynamicBullionChart = dynamic(
  () => import('@/components/BullionChart').then((mod) => mod.BullionChart),
  {
    ssr: false,
    loading: () => (
      <div className="bg-ivory-50 border border-gold-300/70 rounded-2xl p-6 h-[430px] flex items-center justify-center text-sm text-maroon-700 animate-pulse">
        Loading bullion chart...
      </div>
    ),
  }
);

export function BullionChartWrapper(props: BullionChartProps) {
  return <DynamicBullionChart {...props} />;
}
