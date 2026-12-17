# SwarnaDar Architecture

## System Overview

```mermaid
flowchart TD
    UI["App Router Pages (/, /city/slug, /calculator, /portfolio)"]
    INTL["next-intl (en / hi via NEXT_LOCALE cookie)"]
    RATES["GET /api/rates"]
    HIST["GET /api/history"]
    ALERTS["/api/alerts & /api/alerts/check"]
    DB["SQLite / libSQL (Drizzle ORM)"]
    PROVIDER["Bullion Provider Adapter"]
    MITRA["API Mitra (Optional Key)"]
    GOLDAPI["GoldAPI / Metals.dev (Optional Key)"]
    FREE["Zero-Key Engine (gold-api.com + frankfurter.dev + Yahoo Finance)"]

    UI --> INTL
    UI --> RATES
    UI --> HIST
    UI --> ALERTS
    RATES --> DB
    RATES --> PROVIDER
    HIST --> DB
    HIST --> FREE
    ALERTS --> DB
    PROVIDER --> MITRA
    PROVIDER --> GOLDAPI
    PROVIDER --> FREE
```

---

## Directory Structure

| Path | Responsibility |
| :--- | :--- |
| `src/app/` | App Router pages (`/`, `/city/[slug]`, `/calculator`, `/portfolio`), `layout.tsx`, `globals.css`, and API routes under `src/app/api/` |
| `src/components/` | Client & UI components (`BullionContext`, `HeaderControls`, `LiveTickerRibbon`, `BullionChart`, `BillCalculator`, `CityRatesGrid`, `PortfolioManager`, `AlertManager`, `AlertPoller`, `MuhuratBanner`) |
| `src/db/` | Drizzle schema (`schema.ts`), singleton `@libsql/client` bootstrap (`index.ts`), and idempotent seeders (`seed.ts`) |
| `src/lib/pricing/` | City constants & duty schedule (`constants.ts`), unit conversions & `en-IN` formatting (`units.ts`), jewellery bill & portfolio math (`calculator.ts`) |
| `src/lib/providers/` | Hybrid live spot/city provider (`bullion.ts`) and 5-year historical series hydrator (`history.ts`) |
| `src/lib/alerts/` | Target alert rule evaluator and Telegram/Resend webhook dispatcher (`engine.ts`) |
| `src/i18n/` & `src/messages/` | Cookie-based `next-intl` configuration (`request.ts`) and `en.json` / `hi.json` dictionaries |
| `tests/` | Vitest unit & integration suites (`pricing-units`, `calculator`, `providers`, `alerts`) |

---

## Database Schema (`src/db/schema.ts`)

1. **`rate_snapshots`** — Caches live bullion payloads (`cache_key` unique, `provider`, `payload_json`, `fetched_at`, `expires_at`) with a 15-minute TTL.
2. **`historical_rates`** — Stores daily/weekly `date`, `metal` (`XAU` | `XAG`), `usd_per_oz`, `usd_inr`, `duty_pct`, `inr_per_10g_24k`, `inr_per_kg_silver` with a unique index on `(metal, date)` for `onConflictDoUpdate` upserts (6-hour refresh TTL).
3. **`market_events`** — Seeded Indian policy and festival markers (`2024-07-23` Budget 6% duty cut, `2026-04-19` Akshaya Tritiya, `2026-05-15` 15% duty reversion, `2026-11-06` Dhanteras, `2027` upcoming Muhurats).
4. **`price_alerts`** — Client-token-scoped target alerts (`metal`, `city_slug`, `purity`, `unit`, `direction`, `target_inr`, `webhook_type`, `webhook_target`, `status`, `triggered_at`).

*Note: Personal Gold Portfolio holdings are stored local-first in browser `localStorage` (`swarnadar_portfolio_v1`) with JSON export/import backup so users can track holdings without creating an account.*

---

## Key Framework Decisions

- **Next.js 16 + `next-intl` Cookie Mode:** `next.config.ts` wraps `createNextIntlPlugin('./src/i18n/request.ts')` and marks `@libsql/client` in `serverExternalPackages`. `cacheComponents` is kept disabled so `RootLayout` can read `NEXT_LOCALE` cookies cleanly while preserving prefix-free SEO routes (`/city/mumbai`, `/city/chennai`).
- **TradingView Lightweight Charts v5:** Loaded strictly client-side via `next/dynamic(..., { ssr: false })` in `BullionChartWrapper.tsx`, using `chart.addSeries(AreaSeries, ...)` and `createSeriesMarkers(...)`.
- **Heritage Typography:** Tailwind CSS v4 `@theme inline` maps `--font-display` (`Cormorant Garamond` with `Noto Sans Devanagari` fallback) and `--font-sans` (`Plus Jakarta Sans` + `Noto Sans Devanagari`) so both English and Hindi Devanagari headings render cleanly.
