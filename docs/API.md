# SwarnaDar REST API Reference

All endpoints live under `src/app/api/` and validate inputs with `zod`.

---

## `GET /api/rates`

Returns the current gold (`24K`, `22K`, `18K`, `14K`) and silver (`999`, `925`) rates for the requested Indian city, the full 39-hub comparison matrix (covering all 28 States and 8 Union Territories), `USD/INR`, source metadata, and upcoming auspicious Muhurat info. Also triggers non-blocking server-side alert evaluation.

- **Query Parameters:**
  - `city` (optional, default `mumbai`): Any of the 39 supported state/UT city slugs in `INDIAN_CITIES` (e.g., `mumbai`, `delhi`, `chennai`, `bengaluru`, `kolkata`, `hyderabad`, `ahmedabad`, `visakhapatnam`, `guwahati`, `indore`, `bhubaneswar`, `ludhiana`, `srinagar`, `leh`, `port-blair`, `puducherry`, etc.).
  - `refresh` (optional): `'true' | '1'` to bypass the 15-minute SQLite snapshot cache.
- **Response:** `200 OK` (`BullionRatesSnapshot`, `Cache-Control: no-store`) or `400` on invalid city slug.

---

## `GET /api/history`

Returns strictly ascending `YYYY-MM-DD` historical INR price points and Indian macro/festival event markers for TradingView Lightweight Charts.

- **Query Parameters:**
  - `metal` (optional, default `XAU`): `'XAU'` (Gold per 10g 24K) or `'XAG'` (Silver per 1kg).
  - `range` (optional, default `1Y`): `'1W' | '1M' | '3M' | '1Y' | '5Y'`.
- **Response:** `200 OK` `{ metal, range, points: HistoricalPoint[], events: MarketEventMarker[] }`.

---

## `GET /api/alerts` & `POST /api/alerts`

Manages target buy/sell price alerts scoped to the caller's `x-client-token` header (or `swarnadar_client_token` cookie, defaulting to `'anonymous'`).

- **`GET /api/alerts`** — Lists alerts for the active `clientToken` ordered newest first (`{ alerts: PriceAlertRecord[] }`).
- **`POST /api/alerts`** — Creates an alert (`201 Created`):
  ```json
  {
    "metal": "XAU",
    "citySlug": "mumbai",
    "purity": "24K_999",
    "unit": "10g",
    "direction": "below",
    "targetInr": 120000,
    "webhookType": "none",
    "webhookTarget": null
  }
  ```

---

## `PATCH /api/alerts/[id]` & `DELETE /api/alerts/[id]`

Updates (`status`: `'active' | 'paused'`, or `targetInr`) or deletes an alert belonging to the active `clientToken`.

---

## `POST /api/alerts/check`

Evaluates active alerts for the caller's `clientToken` against the latest cached/live bullion snapshot, transitions matching rules to `triggered`, dispatches optional Telegram/Resend webhooks if configured, and returns `{ checked, triggered }`.

---

## `POST /api/locale`

Sets both `NEXT_LOCALE` and `locale` cookies (`maxAge: 1 year`) for `next-intl` switching.

- **Body:** `{ "locale": "en" | "hi" }`
- **Response:** `200 OK` `{ "ok": true, "locale": "hi" }`
