# SwarnaDar (स्वर्णदर) — Indian Gold & Silver Price Tracker

SwarnaDar is a full-stack Indian consumer bullion tracker and jewellery planning web application built with **Next.js 16 (App Router, TypeScript)**, **Tailwind CSS v4**, **Drizzle ORM (`@libsql/client`)**, **TradingView Lightweight Charts v5**, and **`next-intl`** (English + Hindi).

---

## Key Features

- **Live Gold & Silver Rates (All 28 States & 8 UTs — 39 Hubs):** `24K (999)`, `24K (995)`, `22K (916)`, `20K`, `18K (750)`, `14K`, plus Silver (`999 Fine` & `925 Sterling`) with `en-IN` lakh/crore (`₹1,27,750`) formatting.
- **Indian Weight Unit Switcher:** Switch instantly between `1g`, `10g` (national standard), `8g Pavan / Sovereign` (South India), `11.6638g Tola` (North/East traditional), and `1kg` (Silver).
- **Hybrid Multi-Provider + Zero-Key Live Engine:** Works out of the box with zero API keys via live `XAU/USD`, `XAG/USD`, and `USD/INR` spot feeds converted through India's **15% customs duty (10% BCD + 5% AIDC)** and city spreads, or upgrades seamlessly when `API_MITRA_KEY`, `GOLDAPI_KEY`, or `METALS_DEV_KEY` are configured.
- **Jewellery Bill & Old-Gold Exchange Studio (`/calculator`):** Computes `%` or flat `₹/g` making charges, wastage, stone deduction, `₹45` BIS hallmarking fee, **3% GST**, old-gold melting deduction trade-in credit, and generates a WhatsApp-ready quote summary.
- **Interactive Historical Charts (`1W` – `5Y`):** Powered by TradingView `lightweight-charts` v5 with Indian Budget duty-change markers and Akshaya Tritiya / Dhanteras festival markers.
- **Local-First Portfolio & Target Price Alerts (`/portfolio`):** Zero-login holdings ledger (`localStorage` + JSON export/import) and SQLite-backed price alerts with in-app banners, Browser Notification API, and optional Telegram/Email webhooks.
- **Bilingual English & Hindi (`EN` / `हिं`):** Cookie-backed localization preserving clean SEO URLs (`/`, `/city/[slug]`, `/calculator`, `/portfolio`).

---

## Quick Start

**Prerequisites:** Node.js `>= 20.9` and npm.

```bash
cp .env.example .env.local   # Optional: works out of the box with zero API keys
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The local SQLite database (`file:./data/swarnadar.db`) and historical/event seeds initialize automatically on first request.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle (`next build`) |
| `npm run start` | Run production server (`next start`) |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | TypeScript typecheck |
| `npx vitest run` | Run unit & integration test suite |

---

## Indian Pricing & Tax Formulas

- **Landed 24K Bullion Formula:**
  `rawSpotPerGram = (spotUsdPerOz * usdInr) / 31.1034768`
  `landedPerGram = rawSpotPerGram * (1 + dutyRate) * (1 + domesticBullionPremium)`
  - India customs duty schedule modeled in `src/lib/pricing/constants.ts`: `15%` before `2024-07-23`, `6%` from `2024-07-23` to `2026-04-30`, and `15%` (`10% BCD + 5% AIDC`) from `2026-05-01` onward.
- **Jewellery Bill Formula:**
  `Subtotal = Base Metal Value + Making Charges + Wastage + BIS Hallmarking (₹45 default) - Stone Deduction`
  `Total = Subtotal * 1.03 (3% GST) - Old Gold Net Trade-In Credit`

---

## Environment Variables (`.env.local`)

All external API keys are optional. Without them, SwarnaDar uses the Zero-Key Live Engine + SQLite cache.

| Variable | Default / Required | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | `file:./data/swarnadar.db` | Local SQLite file or Turso `libsql://` URL |
| `DATABASE_AUTH_TOKEN` | Optional | Required only for remote Turso (`libsql://`) |
| `API_MITRA_KEY` | Optional | Direct 167+ Indian city retail rates |
| `GOLDAPI_KEY` | Optional | GoldAPI.io live `XAU/INR` & `XAG/INR` |
| `METALS_DEV_KEY` | Optional | Metals.dev live spot fallback |
| `TELEGRAM_BOT_TOKEN` | Optional | Server-side Telegram alert webhook delivery |
| `RESEND_API_KEY` | Optional | Server-side email alert webhook delivery |

---

## Documentation

- [Architecture & Data Flow](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Deployment & Provider Setup](docs/DEPLOYMENT.md)
- [Implementation Plan](docs/implementation_plan.md)
- [Verification Walkthrough](docs/walkthrough.md)
