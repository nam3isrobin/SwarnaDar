# Walkthrough: SwarnaDar (स्वर्णदर) — Indian Gold & Silver Price Tracker

**Project Location:** `/home/ubuntu/.gemini/antigravity/scratch/swarnadar`

---

## What Was Built

### 1. Project Foundation & Heritage Jewellery Boutique Theme
- Scaffolded with **Next.js 16.5.2** (App Router, TypeScript), **Tailwind CSS v4** (`@tailwindcss/postcss`), **Drizzle ORM (`@libsql/client`)**, **TradingView Lightweight Charts v5.4.0**, **next-intl v4.17.3**, and **Vitest v5.1.2**.
- Configured the Heritage Jewellery Boutique palette (`#FCF8F1` ivory, `#581124` royal maroon, `#C59B27` antique 24K gold, `#D97706` saffron) and `Cormorant Garamond` + `Plus Jakarta Sans` + `Noto Sans Devanagari` + `JetBrains Mono` typography in [globals.css](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/app/globals.css) and [layout.tsx](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/app/layout.tsx).

### 2. Indian Bullion Pricing Engine, Providers & Database
- **Database (`src/db/`):** [schema.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/db/schema.ts), [index.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/db/index.ts), and [seed.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/db/seed.ts) using Drizzle ORM + `@libsql/client` (`file:./data/swarnadar.db` locally, Turso-ready) with idempotent table creation and cold-start seeding.
- **Pricing & Units (`src/lib/pricing/`):** [constants.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/lib/pricing/constants.ts), [units.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/lib/pricing/units.ts), and [calculator.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/lib/pricing/calculator.ts) supporting 15 Indian cities, `1g` / `8g Pavan` / `10g` / `11.6638g Tola` / `1kg` conversions, `en-IN` `₹` formatting, historical customs duty schedule (`15%` → `6%` → `15%`), 3% GST + ₹45 hallmarking + making charges + old-gold exchange, and portfolio valuation.
- **Hybrid Providers & Alerts (`src/lib/providers/`, `src/lib/alerts/`):** [bullion.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/lib/providers/bullion.ts), [history.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/lib/providers/history.ts), and [engine.ts](file:///home/ubuntu/.gemini/antigravity/scratch/swarnadar/src/lib/alerts/engine.ts) supporting optional `API_MITRA_KEY` / `GOLDAPI_KEY` / `METALS_DEV_KEY` with a Zero-Key Live Engine (`api.gold-api.com` + `api.frankfurter.dev` / `open.er-api.com` + Yahoo Finance historical series) and SQLite TTL caching.
- **API Routes (`src/app/api/`):** `/api/rates`, `/api/history`, `/api/alerts`, `/api/alerts/[id]`, `/api/alerts/check`, and `/api/locale`.

### 3. Bilingual Heritage UI & Pages
- **English & Hindi (`src/messages/en.json`, `src/messages/hi.json`):** Instant cookie-based `EN` / `हिं` language switching without URL prefix duplication.
- **Components (`src/components/`):** `HeaderControls`, `BullionChart` + `BullionChartWrapper` (TradingView Lightweight Charts v5 with `AreaSeries`, `createSeriesMarkers`, and crosshair tooltips), `MuhuratBanner`, `CityRatesGrid`, `BillCalculator`, `PortfolioManager`, `AlertManager`, and `AlertPoller`.
- **Pages (`src/app/`):**
  - `/` — Live Bullion Command Dashboard
  - `/city/[slug]` — Dynamic SEO city bullion pages
  - `/calculator` — Jewellery Bill & Old-Gold Exchange Studio
  - `/portfolio` — Personal Gold Locker & Target Price Alerts

---

## Verification Results

- **Production Build (`npm run build`):** Passed after the final edit (`src/app/globals.css` Devanagari display font fallback), compiling Next.js 16.5.2 (Turbopack) and generating 11/11 static pages cleanly.
- **Playwright E2E (`/`, `/city/chennai`, `/calculator`, `/portfolio`):** Passed after the final edit with zero console errors, zero page errors, and zero `>=500` responses:
  - `/` renders live `₹` rates and updates across `1g` (`₹12,548`), `10g` (`₹1,25,483`), `8g` (`₹1,00,386`), and `Tola` (`₹1,46,361`).
  - `EN` ↔ `हिं` toggle renders all Hindi headings and UI copy cleanly in Devanagari.
  - `/city/chennai`, `/calculator` (`20g 22K` bill -> `₹2,65,434` total with making charges, ₹45 hallmarking, and 3% GST), and `/portfolio` (holding creation with live P&L + target alert creation) all verified live.
- **Unit & Type Checks (run prior to the 1-line CSS font-fallback edit):** `npx vitest run` passed 4 test files (15 tests total across `calculator.test.ts`, `pricing-units.test.ts`, `alerts.test.ts`, `providers.test.ts`) and `npx tsc --noEmit` exited 0.

### Screenshots

![Home page live INR rates in English](/home/ubuntu/.gemini/antigravity/brain/a6e40899-456b-4733-a254-bac7b33ccaf8/home-en.png)

![Home page toggled to Hindi Devanagari](/home/ubuntu/.gemini/antigravity/brain/a6e40899-456b-4733-a254-bac7b33ccaf8/home-hi.png)

![Calculator computing making charges and 3% GST](/home/ubuntu/.gemini/antigravity/brain/a6e40899-456b-4733-a254-bac7b33ccaf8/calculator.png)

![Portfolio holding and target alert created](/home/ubuntu/.gemini/antigravity/brain/a6e40899-456b-4733-a254-bac7b33ccaf8/portfolio.png)
