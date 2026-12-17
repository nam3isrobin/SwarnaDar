# Deployment & Provider Setup

SwarnaDar uses `@libsql/client` with Drizzle ORM, so the exact same codebase runs locally with a file-based SQLite database and deploys to serverless platforms (like Vercel + Turso) with environment variables alone.

---

## 1. Local / Self-Hosted Node or Docker

No external database or API keys are required.

```bash
cp .env.example .env.local
npm install
npm run build
npm run start
```

- `DATABASE_URL` defaults to `file:./data/swarnadar.db`.
- `./data/` and all SQLite tables (`rate_snapshots`, `historical_rates`, `market_events`, `price_alerts`) are created and seeded automatically on cold start.
- For Docker or VPS hosting, mount `./data` as a persistent volume so cached snapshots and alerts survive container restarts.

---

## 2. Vercel + Turso (`libsql://`) Deployment

1. Create a Turso database and obtain `TURSO_DATABASE_URL` (`libsql://...`) and an auth token.
2. Optionally push schema via Drizzle Kit:
   ```bash
   DATABASE_URL="libsql://..." DATABASE_AUTH_TOKEN="..." npx drizzle-kit push
   ```
   *(Cold-start `ensureDbReady()` also creates tables idempotently if empty.)*
3. Configure environment variables in Vercel:
   - `DATABASE_URL=libsql://...`
   - `DATABASE_AUTH_TOKEN=...`
   - Plus any optional provider/webhook keys below.

---

## 3. Optional Commercial Data & Alert Providers

| Env Var | Provider | Behavior |
| :--- | :--- | :--- |
| `API_MITRA_KEY` | API Mitra (`apimitra.in`) | Tier 1: Direct city-level 24K/22K/18K Indian retail quotes |
| `GOLDAPI_KEY` | GoldAPI.io | Tier 2: Real-time `XAU/INR` & `XAG/INR` spot quotes |
| `METALS_DEV_KEY` | Metals.dev | Tier 2 fallback spot feed |
| *(none)* | Zero-Key Live Engine | Tier 3 default: `api.gold-api.com` + `api.frankfurter.dev` / `open.er-api.com` + India 15% duty & city spreads |
| `TELEGRAM_BOT_TOKEN` | Telegram Bot API | Sends background messages when an alert with `webhookType: "telegram"` triggers |
| `RESEND_API_KEY` | Resend | Sends email notifications when an alert with `webhookType: "email"` triggers |
