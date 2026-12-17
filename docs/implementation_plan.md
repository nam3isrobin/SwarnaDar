# Implementation Plan: SwarnaDar (स्वर्णदर) — Indian Gold & Silver Price Tracker

## Goal Description

Build **SwarnaDar (स्वर्णदर)**, a full-stack Indian consumer bullion intelligence and jewellery planning web application tailored for everyday Indian jewellery buyers and personal gold investors.

The application combines a **Heritage Jewellery Boutique** aesthetic (royal maroon, antique 24K gold, saffron accents, silk ivory surfaces, and refined serif/Devanagari typography) with real-time financial precision (`en-IN` lakh/crore formatting, tabular numerals, multi-unit toggles for `1g`, `10g`, `8g Pavan/Sovereign`, and `11.664g Tola`).

### Confirmed Architecture & Product Decisions
- **Audience & Focus:** Consumer Hub serving both jewellery shoppers and personal gold investors.
- **Data Strategy:** Hybrid Multi-Provider backend adapter supporting **API Mitra** (city-wise 24K/22K/18K rates) and **GoldAPI.io / Metals.dev** (real-time XAU/INR) when keys are configured, paired with a **Zero-Key Live Fallback Engine** (`api.gold-api.com` + `api.frankfurter.dev` / `open.er-api.com` + Yahoo Finance historical series) passed through an **Indian Landed Bullion Formula** (15% customs duty = 10% BCD + 5% AIDC as of May 2026 CBIC/Ministry of Finance rules, plus city-level bullion dealer spreads).
- **v1 Features:**
  1. Live `24K (999)`, `22K (916)`, and `18K (750)` city rates across 15 major Indian hubs with unit switching (`1g`, `10g`, `8g Pavan`, `11.664g Tola`).
  2. Companion **Silver (Chandi)** tracker (`999 Fine` & `925 Sterling`, per `10g` & `1kg`).
  3. **Jewellery Bill & Old-Gold Exchange Calculator** (flat ₹/g or % making charges, wastage, stone deduction, ₹45 BIS hallmarking fee, **3% GST** on gold + making charges, and trade-in deduction).
  4. **Interactive Historical Charts** (`1W`, `1M`, `3M`, `1Y`, `5Y`) with USD/INR context and Indian macro/festive event markers (Budget duty revisions, Akshaya Tritiya, Dhanteras).
  5. **Frictionless Local-First Gold Portfolio & Price Alerts** (localStorage holdings + JSON backup, SQLite alert rules, in-app banners + Browser Notifications + optional Telegram/Email webhook).
  6. **Bilingual English + Hindi (`en` / `hi`) toggle** via `next-intl`.
- **Stack & Runtime:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Drizzle ORM with `@libsql/client` (local `file:./data/swarnadar.db` out of the box, Turso cloud-ready), TradingView `lightweight-charts` v5, `next-intl`, and Vitest.
- **Target Project Directory:** `/home/ubuntu/.gemini/antigravity/scratch/swarnadar`

---

## User Review Required

> [!IMPORTANT]
> **Workspace & Project Location**
> Because no workspace is currently open, implementation will scaffold the new Next.js project at `/home/ubuntu/.gemini/antigravity/scratch/swarnadar`. After approving this plan, you may set that folder as your active workspace.

> [!NOTE]
> **Zero-Key Live Data vs. Commercial Retail Feeds**
> Out of the box (with zero API keys), SwarnaDar pulls live international `XAU/USD`, `XAG/USD`, and `USD/INR` spot feeds and applies India's 15% import duty (10% BCD + 5% AIDC) plus calibrated city spreads—producing ~₹1,27,400–₹1,28,500 per 10g 24K and ~₹1,51,800 per 1kg Silver (matching mid-December 2026 Indian retail levels). The UI transparently badges derived city rates vs. direct retail city quotes when `API_MITRA_KEY` or `GOLDAPI_KEY` is added to `.env.local`.

> [!NOTE]
> **Next.js 16 `cacheComponents` & Cookie Locale Choice**
> Context7 documentation for Next.js 16 + `next-intl` notes that enabling `cacheComponents: true` enforces `<Suspense>` boundaries around `cookies()` in `RootLayout`. To preserve clean, prefix-free SEO URLs (`/`, `/city/mumbai`, `/calculator`, `/portfolio`) with instant cookie-based English/Hindi switching, `next.config.ts` will keep `cacheComponents` disabled and rely on our explicit SQLite TTL caching layer inside `rate_snapshots` and `historical_rates`.

---

## System Architecture

```mermaid
flowchart TD
    UI["Client & RSC Pages (Home, /city/slug, /calculator, /portfolio)"]
    INTL["next-intl (en / hi via locale cookie)"]
    API_RATES["GET /api/rates"]
    API_HIST["GET /api/history"]
    API_ALERTS["/api/alerts & /api/alerts/check"]
    CACHE["SQLite / libSQL Cache (rate_snapshots, historical_rates, price_alerts)"]
    ADAPTER["Bullion Provider Adapter"]
    P_MITRA["API Mitra (Optional Key: 167+ Cities)"]
    P_GOLDAPI["GoldAPI.io / Metals.dev (Optional Key: Spot XAU/INR)"]
    P_FREE["Zero-Key Live Fallback (gold-api.com + frankfurter.dev + Yahoo Finance)"]
    NOTIFY["Alert Dispatcher (In-App + Web Push + Telegram/Email Webhook)"]

    UI --> INTL
    UI --> API_RATES
    UI --> API_HIST
    UI --> API_ALERTS

    API_RATES --> CACHE
    API_RATES --> ADAPTER
    API_HIST --> CACHE
    API_HIST --> P_FREE
    API_ALERTS --> CACHE
    API_RATES --> NOTIFY

    ADAPTER --> P_MITRA
    ADAPTER --> P_GOLDAPI
    ADAPTER --> P_FREE
```

---

## Proposed Changes

### 1. Project Scaffolding, Next.js Config & Heritage Design System

Scaffold inside `/home/ubuntu/.gemini/antigravity/scratch/swarnadar` using Next.js App Router, TypeScript, Tailwind CSS v4, Drizzle ORM (`@libsql/client`), `lightweight-charts` v5, `next-intl`, and `lucide-react`.

#### [NEW] package.json
Key dependencies verified via Context7:
- `next`, `react`, `react-dom`
- `drizzle-orm`, `@libsql/client`, `drizzle-kit`
- `lightweight-charts` (v5 tree-shakeable series API)
- `next-intl`
- `lucide-react`, `zod`
- Dev dependencies: `typescript`, `@tailwindcss/postcss`, `tailwindcss`, `vitest`, `@vitejs/plugin-react`, `vite-tsconfig-paths`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@playwright/test`

#### [NEW] next.config.ts
Wraps Next.js config with `createNextIntlPlugin()` (from `next-intl/plugin`) and preserves `serverExternalPackages: ['@libsql/client']` for portable local/Turso SQLite support:
```typescript
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const nextConfig: NextConfig = {
  serverExternalPackages: ['@libsql/client'],
};

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
export default withNextIntl(nextConfig);
```

#### [NEW] postcss.config.mjs
Tailwind CSS v4 PostCSS plugin configuration (no `tailwind.config.js` or `autoprefixer` needed):
```javascript
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};
```

#### [NEW] src/app/globals.css
Defines the **Heritage Jewellery Boutique** theme tokens via Tailwind CSS v4 `@theme` and maps `next/font/google` CSS variables (`Cormorant Garamond`, `Plus Jakarta Sans`, `Noto Sans Devanagari`, `JetBrains Mono`):
```css
@import "tailwindcss";

@theme inline {
  --font-display: var(--font-cormorant), Georgia, serif;
  --font-sans: var(--font-jakarta), var(--font-devanagari), system-ui, sans-serif;
  --font-mono: var(--font-jetbrains), ui-monospace, monospace;

  --color-ivory-50: #FCF8F1;
  --color-ivory-100: #F6EFE2;
  --color-ivory-200: #E5D8C0;
  --color-maroon-950: #3D0A18;
  --color-maroon-900: #581124;
  --color-maroon-700: #7A283D;
  --color-gold-600: #A67C10;
  --color-gold-500: #C59B27;
  --color-gold-300: #E6CB7D;
  --color-gold-100: #F8EED1;
  --color-saffron-600: #D97706;
  --color-emerald-700: #15803D;
  --color-crimson-700: #B91C1C;
}

.tabular-inr {
  font-variant-numeric: tabular-nums;
}
```

#### [NEW] .env.example
Documents optional provider keys and database overrides (zero keys required to run locally):
```env
DATABASE_URL=file:./data/swarnadar.db
# DATABASE_AUTH_TOKEN=
# API_MITRA_KEY=
# GOLDAPI_KEY=
# METALS_DEV_KEY=
# TELEGRAM_BOT_TOKEN=
# RESEND_API_KEY=
```

---

### 2. Database Layer (Drizzle ORM + `@libsql/client`)

#### [NEW] drizzle.config.ts
Configures Drizzle Kit against `DATABASE_URL` (supporting local `file:./data/swarnadar.db` and remote Turso `libsql://`):
```typescript
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'turso',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'file:./data/swarnadar.db',
    authToken: process.env.DATABASE_AUTH_TOKEN,
  },
});
```

#### [NEW] src/db/schema.ts
Defines four normalized SQLite tables via `drizzle-orm/sqlite-core`:
1. `rateSnapshots`: caches latest national/city bullion payloads (`cacheKey` unique text, `provider` text, `payloadJson` text, `fetchedAt` integer epoch ms, `expiresAt` integer epoch ms).
2. `historicalRates`: stores daily/weekly `date` (`YYYY-MM-DD`), `metal` (`XAU` | `XAG`), `usdPerOz`, `usdInr`, `dutyPct`, `inrPer10g24k`, `inrPerKgSilver`, with a composite unique index on `(metal, date)` for `onConflictDoUpdate` upserts.
3. `marketEvents`: stores Indian macro & festive timeline markers (`eventDate`, `slug`, `titleEn`, `titleHi`, `category` `'policy' | 'festival'`, `impactNoteEn`, `impactNoteHi`).
4. `priceAlerts`: stores user-configured target alerts scoped by browser `clientToken` (`id`, `clientToken`, `metal`, `citySlug`, `purity`, `unit`, `direction`, `targetInr`, `webhookType`, `webhookTarget`, `status`, `lastCheckedAt`, `triggeredAt`, `createdAt`).

#### [NEW] src/db/index.ts
Initializes a singleton `@libsql/client` + `drizzle` instance, automatically ensuring `./data` exists for local `file:` URLs and running idempotent table initialization / seed bootstrapping on cold start so `npm run dev` works without manual setup steps.

#### [NEW] src/db/seed.ts
Seeds:
- Historical Indian macro & festival markers (`2024-07-23` Budget 6% Duty Cut, `2026-04-19` Akshaya Tritiya 2026, `2026-05-15` May 2026 15% Duty Reversion, `2026-11-06` Dhanteras 2026, `2027-05-09` Akshaya Tritiya 2027, `2027-10-27` Dhanteras 2027).
- Baseline fallback historical points so charts render immediately even in offline/sandboxed testing.

---

### 3. Indian Bullion Pricing Engine & Hybrid Provider Adapter

#### [NEW] src/lib/pricing/constants.ts
- `TROY_OUNCE_IN_GRAMS = 31.1034768`
- `INDIA_GST_RATE = 0.03` (3% GST on jewellery gold value + making charges)
- `DEFAULT_HALLMARK_FEE_INR = 45`
- Historical Indian customs duty schedule lookup `getIndiaCustomsDutyRate(isoDate)`:
  - Before `2024-07-23`: `0.15` (10% BCD + 5% AIDC)
  - `2024-07-23` to `2026-04-30`: `0.06` (5% BCD + 1% AIDC)
  - `2026-05-01` onward: `0.15` (10% BCD + 5% AIDC)
- `INDIAN_CITIES` metadata for 15 major bullion hubs (`mumbai`, `delhi`, `chennai`, `bengaluru`, `kolkata`, `hyderabad`, `ahmedabad`, `pune`, `jaipur`, `kochi`, `coimbatore`, `surat`, `lucknow`, `chandigarh`, `patna`) with regional retail spread bps, English/Hindi names, and default local unit preferences (e.g., `8g` Pavan highlighted for Chennai/Kochi/Coimbatore).

#### [NEW] src/lib/pricing/units.ts
- Pure conversion & `Intl.NumberFormat('en-IN')` formatting helpers:
  - `convertPerGramToUnit(perGramInr, unit)`: `1g` (`*1`), `10g` (`*10`), `8g` (`*8` Pavan/Sovereign), `tola` (`*11.6638`), `1kg` (`*1000`).
  - `deriveKaratPerGram(rate24kPerGram, purity)`: `24K_999` (`1`), `24K_995` (`0.996`), `22K` (`22/24`), `20K` (`20/24`), `18K` (`18/24`), `14K` (`14/24`).
  - `formatINR(amount, decimals)`: formats `₹1,27,750` cleanly using `en-IN` grouping.

#### [NEW] src/lib/pricing/calculator.ts
Pure deterministic calculator module (covered by exhaustive Vitest unit tests):
- `calculateJewelleryBill(input)`: computes `baseMetalValue`, `netGoldWeight`, `makingCharges` (supports `percent` or `per_gram` or `flat`), `wastageValue`, `hallmarkingFee`, `subtotalBeforeTax`, `gstAmount` (`3%`), `grossTotal`, `oldGoldNetCredit` (deducting melting/purity loss %), and `finalPayable`.
- `calculatePortfolioValuation(holdings, currentRates)`: aggregates total pure-gold-equivalent grams, invested cost, current market value, unrealized P&L (₹ and %), and per-holding breakdown.

#### [NEW] src/lib/providers/bullion.ts
Hybrid multi-provider service with circuit-breaker fallback and 15-minute SQLite TTL caching:
1. **Tier 1 (City Retail Key):** If `process.env.API_MITRA_KEY` is present, queries `https://api.apimitra.in/commodities?metal=gold&city=...` for direct retail city rates.
2. **Tier 2 (Spot Bullion Key):** If `process.env.GOLDAPI_KEY` or `METALS_DEV_KEY` is present, queries live `XAU/INR` and `XAG/INR` directly.
3. **Tier 3 (Zero-Key Live Engine — default):** Parallel fetch of:
   - `https://api.gold-api.com/price/XAU` & `https://api.gold-api.com/price/XAG`
   - `https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR` (backup: `https://open.er-api.com/v6/latest/USD`)
   - Applies `calculateIndianLandedRate()` (`spotUsdPerOz * usdInr / 31.1034768 * (1 + duty) * (1 + bullionPremium)`), computing all 15 city rows with transparent `sourceMode: 'derived_spot' | 'retail_city_api' | 'cached_fallback'`.

#### [NEW] src/lib/providers/history.ts
Fetches & caches 5-year historical series in `historicalRates` SQLite table (6-hour TTL):
- Pulls `GC=F` (Gold) and `SI=F` (Silver) from `https://query1.finance.yahoo.com/v8/finance/chart/{symbol}?range=5y&interval=1wk` (and `1mo`/`1d` for short ranges) + historical `USD/INR` from `https://api.frankfurter.dev/v1/{start}..{end}?base=USD&symbols=INR`.
- Joins by nearest business date, applies `getIndiaCustomsDutyRate(date)`, upserts via Drizzle `onConflictDoUpdate`, and merges `marketEvents` for TradingView chart markers.

---

### 4. API Route Handlers & Alert Engine

#### [NEW] src/app/api/rates/route.ts
`GET /api/rates?city=mumbai` — Validates city slug with `zod`, serves fresh/cached bullion snapshot (`24K/22K/18K` gold, `999/925` silver, `USD/INR`, 15-city matrix, upcoming auspicious Muhurat countdown), and invokes non-blocking `evaluatePriceAlerts(snapshot)`.

#### [NEW] src/app/api/history/route.ts
`GET /api/history?metal=XAU&range=1Y` — Returns `{ points: [...], events: [...] }` formatted cleanly for Lightweight Charts (`YYYY-MM-DD` `BusinessDay` or `UTCTimestamp` seconds, strictly sorted ascending).

#### [NEW] src/app/api/alerts/route.ts & src/app/api/alerts/[id]/route.ts
CRUD endpoints for target price alerts (`GET`, `POST`, `PATCH`, `DELETE`) scoped via `x-client-token` cookie/header. Includes `POST /api/alerts/check` which evaluates active rules against current rates, marks triggered rules in SQLite, and optionally dispatches Telegram Bot (`TELEGRAM_BOT_TOKEN`) or Resend Email (`RESEND_API_KEY`) webhooks when configured.

#### [NEW] src/app/api/locale/route.ts
`POST /api/locale` — Validates `{ locale: 'en' | 'hi' }`, sets an HTTP cookie (`locale`), and returns `{ ok: true }`.

---

### 5. Internationalization (`next-intl` English & Hindi)

#### [NEW] src/i18n/request.ts
Reads `locale` cookie (`en` default, `hi` fallback-validated) and loads `src/messages/{locale}.json`.

#### [NEW] src/messages/en.json & src/messages/hi.json
Complete bilingual dictionaries covering navigation, hero rates, purity badges (`24K शुद्ध सोना`, `22K आभूषण`), unit labels (`ग्राम`, `तोला`, `पावन`), calculator fields (`मेकिंग चार्ज`, `जीएसटी 3%`, `पुराना सोना विनिमय`), portfolio/alerts, city names in Devanagari, and festive Muhurat banners.

---

### 6. UI Components & Pages (Heritage Jewellery Boutique)

#### [NEW] src/app/layout.tsx
Loads Google Fonts (`Cormorant_Garamond`, `Plus_Jakarta_Sans`, `Noto_Sans_Devanagari`, `JetBrains_Mono`), wraps the app in `NextIntlClientProvider`, renders the royal maroon & antique gold **Top Navbar + Live Ticker Ribbon**, and includes a client `AlertPoller` + toast/Web Notification bridge.

#### [NEW] src/components/BullionChart.tsx (Client Component, loaded via `next/dynamic(..., { ssr: false })`)
Uses TradingView `lightweight-charts` v5 exact API verified via Context7:
- `createChart(container, { autoSize: true, ... })` with Heritage Ivory/Maroon/Gold styling.
- `chart.addSeries(AreaSeries, ...)` for INR Gold/Silver trend.
- `createSeriesMarkers(series, markers)` for Budget duty changes and Akshaya Tritiya / Dhanteras markers (strictly matching existing series dates).
- `chart.subscribeCrosshairMove` tooltip displaying exact INR rate (`₹/10g` or `₹/kg`), USD spot, USD/INR rate, and macro event notes on hover.
- Cleanup via `chart.remove()` on unmount.

#### [NEW] src/components/HeaderControls.tsx
Sticky Heritage Boutique control bar featuring:
- City Selector (15 Indian cities with search + quick metros)
- Weight Unit Switcher (`1g` | `10g` | `8g Pavan` | `11.664g Tola`)
- Metal Tab / Companion Pill (Gold + Silver quick view)
- `EN / हिं` Language Toggle (`POST /api/locale` + `router.refresh()`)

#### [NEW] src/components/BillCalculator.tsx
Interactive Jewellery Bill & Old-Gold Exchange Studio:
- Visual itemized receipt card styled like a heritage zaveri bill (Base Metal Value, Making Charges % or ₹/g, Wastage, Stone Deduction, Hallmarking ₹45, 3% GST breakdown, Old Gold Trade-in credit, Final Payable).
- "Copy WhatsApp Quote" button generating a neat shareable breakdown.

#### [NEW] src/components/PortfolioManager.tsx & src/components/AlertManager.tsx
- Local-first holdings ledger (`localStorage` + JSON Export/Import) tracking Coins/Bars, 22K Jewellery, Digital Gold, and Gold ETFs/SGB units with live unrealized gain/loss.
- Target Alert creator + live Browser Notification permission toggle + optional Telegram Chat ID / Email webhook config.

#### [NEW] App Pages
- `src/app/page.tsx`: Main Bullion Dashboard (Hero 24K/22K/18K + Silver cards, Lightweight Chart, City Rates table, Quick Bill Estimator, Upcoming Muhurat Card).
- `src/app/city/[slug]/page.tsx`: Dynamic city bullion route with `generateMetadata` SEO titles/descriptions, city unit breakdown table (`1g`, `8g`, `10g`, `1 Tola`, `100g`), Silver rate, and calculator pre-filled with that city's rate.
- `src/app/calculator/page.tsx`: Dedicated Jewellery Bill & Old-Gold Exchange Studio page.
- `src/app/portfolio/page.tsx`: Dedicated Personal Gold Locker & Price Alerts page.

---

## Verification Plan

### Automated Tests
1. **Unit & Integration Tests (Vitest):**
   - Command: `npx vitest run`
   - Coverage:
     - `tests/pricing-units.test.ts`: Validates `en-IN` lakh/crore formatting, `24K/22K/18K/14K` purity ratios, `1g / 8g Pavan / 10g / 11.6638g Tola / 1kg` conversions, and historical customs duty lookup (`15%` vs `6%` vs `15%`).
     - `tests/calculator.test.ts`: Validates % vs ₹/g making charges, 3% GST calculation on `(gold + making + hallmarking)`, stone deduction, and old-gold melting loss trade-in math.
     - `tests/providers.test.ts`: Validates `api.gold-api.com` + `frankfurter.dev` response parsing, Indian landed price math, SQLite cache hit/miss behavior, and graceful fallback when upstream fetches fail.
     - `tests/alerts.test.ts`: Validates `above` / `below` target alert evaluation and state transition from `active` to `triggered`.
2. **Type Checking & Production Build:**
   - Commands: `npx tsc --noEmit` and `npm run build`
   - Ensures zero TypeScript errors, valid Drizzle schema types, clean `next-intl` SSR/client compilation, and valid dynamic city routes.

### Manual & Browser Verification
1. **Start Local Server:** Run `npm run dev` (or `npm run build && npm run start`) inside `/home/ubuntu/.gemini/antigravity/scratch/swarnadar`.
2. **Live Dashboard & Bilingual Verification (Chrome DevTools / Browser):**
   - Open `http://localhost:3000`, verify zero console/page errors, verify live `₹` rates render in Indian `en-IN` format (`₹1,27,xxx`) with `Gold`, `Silver`, and `USD/INR` source timestamp badge.
   - Switch units (`1g` → `10g` → `8g Pavan` → `11.664g Tola`) and verify card prices update mathematically.
   - Switch city (`Mumbai` → `Chennai` → `Delhi`) and navigate to `/city/chennai` to verify dynamic SEO metadata and city breakdown table.
   - Toggle `EN` ↔ `हिं` and verify Devanagari translations render cleanly without layout overflow.
3. **Interactive Chart, Calculator & Portfolio Flows:**
   - Switch chart ranges (`1W`, `1M`, `1Y`, `5Y`) and hover crosshair to verify TradingView Lightweight Charts v5 markers & tooltips.
   - On `/calculator`, compute a `10g 22K` necklace with `12%` making charge + `3% GST` + old-gold exchange and verify the itemized bill matches exact math.
   - On `/portfolio`, add a holding, verify P&L updates against live rates, export/re-import JSON, create a price alert, and verify persistence across reload.
