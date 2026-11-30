# Shopaged

**AI-assisted inventory triage and hyperlocal promo assistant for independent shops.**

[Live demo](https://shopaged.vercel.app) · [Source](https://github.com/tejasec/shopaged)

Shopaged turns a shop's daily stock sheet into a short, explainable action list — what to clear, what to reorder, and a ready-to-send WhatsApp message or printable in-store poster. No login, no database, and no API key required for the core workflow.

## Preview

| Light mode                                               | Dark mode                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------ |
| ![Shopaged dashboard in light mode](docs/screenshot.png) | ![Shopaged dashboard in dark mode](docs/screenshot-dark.png) |

---

## The problem it solves

Independent kirana stores, bakeries, pharmacies and boutiques lose money in four quiet ways:

- near-expiry batches sit on the shelf until they are worthless;
- dead stock ties up cash for weeks;
- fast-moving items run out before the next supplier delivery;
- owners have no time or marketing help to turn surplus into a local promotion.

Quick-commerce has raised the bar on convenience. Local shops need a two-minute daily habit, not another complicated dashboard.

## How Shopaged maps to the brief

| Problem statement pain                           | What Shopaged does                                                                                                       | Where to see it                                                 |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Stock is tracked on paper or a basic spreadsheet | Imports a validated CSV in the browser, or starts from four realistic demo shops                                         | **Import CSV**, **Demo shop** picker                            |
| Expiry dates are missed                          | Flags batches expiring in 5 days or fewer; 2 days or fewer gets a 30% clearance rule; already-expired batches are pulled | **Today's triage → Expiring / Expired**                         |
| Dead stock is invisible                          | Flags SKUs with no sale for 21 days, shows capital tied up at cost, and suggests a bundle                                | **Dead stock** tab                                              |
| Fast movers run out                              | Compares days of cover with supplier lead time and calculates a reorder quantity                                         | **Restock** tab                                                 |
| Promotions take too long to write                | Builds a WhatsApp message and an A4 poster from the same triage, with tone and offer-depth controls                      | **Promo studio**                                                |
| Neighborhood reach is manual                     | One-click copy, a `wa.me` share link, printable poster, and CSV export                                                   | **Copy message / Open WhatsApp / Print poster / Export triage** |
| AI can be unreliable or unavailable              | Deterministic rules run every time; optional server-side AI polish is additive and falls back to the template            | **Polish with AI** (optional)                                   |

The core decision engine is deliberately **deterministic and explainable**. A shop owner can see exactly why a batch was flagged. The optional AI layer only rewrites the already-decided promo copy; it never decides what is expiring or what to reorder.

## Demo in 60 seconds

1. Open the [live demo](https://shopaged.vercel.app) — no login.
2. Pick a demo shop: grocery, bakery, pharmacy or boutique.
3. Read **Today's brief** and the four KPI cards.
4. Filter with the tabs, search by product/category/batch, or change the sort.
5. Click an item to pin it to the top of the promo.
6. Choose **WhatsApp** or **In-store poster**, adjust tone and offer depth, then copy or print.
7. Open **Import CSV**, download the template, and replace the shop's stock with your own sheet.

## Triage rules

All thresholds live in [`lib/triage.ts`](lib/triage.ts) and are covered by unit tests.

| Status                  | Rule                                             | Suggested action                     |
| ----------------------- | ------------------------------------------------ | ------------------------------------ |
| **Expired**             | Days to expiry ≤ 0                               | Pull the batch and log wastage       |
| **Expiring — critical** | 1–2 days left                                    | Clear in 48 hours at 30% off         |
| **Expiring**            | 3–5 days left                                    | Run a short offer at 20% off         |
| **Dead stock**          | No sale for ≥ 21 days, stock > 0, not expiring   | Bundle and clear at 25% off          |
| **Low stock**           | Stock = 0, or days of cover ≤ supplier lead time | Reorder using the suggested quantity |
| **Overstock**           | More than 45 days of cover, not dead or expiring | Promote this week at 15% off         |
| **Healthy**             | None of the above                                | No action                            |

Supporting calculations:

- **Daily velocity** = `unitsSold30d / 30`
- **Days of cover** = `stock / dailyVelocity` (or 0 when stock is zero)
- **Reorder quantity** = `max(1, ceil(dailyVelocity × (leadTimeDays + 7) − stock))`
- **Value at risk** = retail value of expiring + dead-stock batches
- **Dead capital** = stock × unit cost for dead-stock SKUs

## Features

- **Daily brief** — a four-line "short list" for the owner, generated from the same assessment.
- **KPI snapshot** — value at risk, batches expiring in 5 days, dead stock, and restock units.
- **Triage queue** — tabs for All, Expired, Expiring, Dead stock, Restock and Overstock, with search, sort, and per-item **delete** buttons next to each card (with live announcements and one-click demo restore).
- **Explainable cards** — stock, days to expiry, days of cover, retail value, and a concrete next action.
- **Light & dark themes** — persistent top-right theme toggle (`localStorage` + `prefers-color-scheme`), while keeping the printable A4 poster on crisp white paper.
- **Promo studio** — friendly/urgent/premium/Hinglish tones, 10–40% offer depth, dead-stock + fast-mover combo ideas, WhatsApp preview, supplier restock WhatsApp order, and a print-ready A4 poster with a client-side WhatsApp reservation QR code.
- **CSV & Quick Add ingest** — quoted fields, CRLF, BOM, header aliases, strict per-row validation, 256 KB / 300-row caps, no partial imports, plus a **Quick add (paper slip)** form for single manual entries.
- **CSV export** — triage columns plus formula-injection protection for spreadsheet apps.
- **Four demo shops** — grocery, bakery, pharmacy and boutique, with expiry dates generated relative to today.
- **Optional AI polish** — a server-side route with payload validation, rate limiting, a 9-second timeout, and a template fallback.
- **Accessibility** — semantic landmarks, skip link, keyboard tabs, native dialog, visible focus, live regions, reduced-motion support, and print styles.
- **Security headers** — CSP, HSTS on Vercel, `nosniff`, frame denial, referrer policy, and a restrictive permissions policy.

## Tech stack

- **Next.js 15.5** App Router, **React 19.2**, **TypeScript 5.9**
- **Vitest 3.2** + **Testing Library** + **axe-core** for tests
- Plain custom CSS (no UI or icon library)
- No database, no authentication, no client-side analytics

The first-load JavaScript is about **122 kB**; the app has three production routes: `/`, `/api/promo`, and the icon.

## Run locally

Requirements: **Node.js 20.9+**.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The core workflow works with no environment variables.

### Optional AI polish

The **Polish with AI** button is the only feature that needs a key. Without one, the route returns a friendly `503` and the local template stays in place.

```bash
cp .env.example .env.local
# then set OPENAI_API_KEY in .env.local
```

Supported server-side variables:

| Variable          | Required | Purpose                                                             |
| ----------------- | -------- | ------------------------------------------------------------------- |
| `OPENAI_API_KEY`  | No       | Enables the optional AI polish route                                |
| `OPENAI_MODEL`    | No       | Model name, defaults to `gpt-4o-mini`                               |
| `OPENAI_BASE_URL` | No       | OpenAI-compatible base URL, defaults to `https://api.openai.com/v1` |

Never prefix the key with `NEXT_PUBLIC_`. It is read only in the server route.

## Scripts

| Command                 | What it does                                                                  |
| ----------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`           | Start the development server                                                  |
| `npm run build`         | Production build                                                              |
| `npm start`             | Serve the production build                                                    |
| `npm run typecheck`     | TypeScript check with `tsc --noEmit`                                          |
| `npm test`              | Run the full Vitest suite                                                     |
| `npm run test:watch`    | Watch mode                                                                    |
| `npm run format`        | Format with Prettier                                                          |
| `npm run format:check`  | Check formatting                                                              |
| `npm run secrets:check` | Scan tracked files for hardcoded secrets and tracked `.env` files             |
| `npm run repo:size`     | Check the 10 MB limit, the single `main` branch, and the `.git` remote suffix |
| `npm run verify`        | Typecheck → tests → build → secret scan → repo compliance                     |

## CSV format

Download the template from the import dialog, or start with:

```csv
name,category,unit,stock,unit_cost,price,expiry_date,units_sold_30d,days_since_last_sale,lead_time_days,batch_code
Amul Taaza Milk 1L,Dairy,packs,18,54,62,2026-12-01,120,0,2,MLK-2401
```

Rules:

- `expiry_date` must be a real calendar date in `YYYY-MM-DD` format.
- Stock, units sold, days since last sale and lead time are whole numbers.
- Prices accept up to two decimals.
- `batch_code` is optional and defaults to `CSV`.
- Unknown columns are ignored with a warning.
- A single invalid row blocks the whole import, so a partial or silently wrong stock file is impossible.
- Limits: **256 KB**, **300 data rows**, **25 reported issues**.

## Security

- **No hardcoded secrets.** `.env*` files are ignored; `.env.example` contains only empty placeholders. `npm run secrets:check` scans tracked files.
- **Server-side key only.** The AI route reads `OPENAI_API_KEY` from the environment and never sends it to the browser.
- **Strict input validation.** The AI payload is type-checked, length-capped, and rejected if offer prices exceed shelf prices.
- **Rate limiting.** Eight AI requests per minute per IP, in-memory and per instance. This is a best-effort guard, not a WAF.
- **Bounded upstream call.** A 9-second timeout and a 12 KB request-body guard prevent hung or oversized requests.
- **Graceful fallback.** Missing key, upstream error, timeout, or rate limit all keep the deterministic template.
- **CSV hardening.** Size/row caps, control-character stripping, duplicate-header detection, strict numeric/date parsing, and formula-injection neutralisation on export.
- **Browser safety.** React escaping throughout; no `dangerouslySetInnerHTML`; no cookies, database, or PII.
- **Headers.** Production CSP, HSTS on Vercel, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.

## Accessibility

The interface targets **WCAG 2.2 AA**:

- semantic `header`, `main`, `footer`, `section`, and heading order with one `h1`;
- a skip link to `#main`;
- an ARIA tablist with roving `tabindex`, arrow/Home/End keys, `aria-selected`, and a labelled tabpanel;
- a native `<dialog>` for import, with focus moved into the dialog and returned on close; Escape closes it;
- visible 3 px focus rings and 44 px minimum button targets;
- labels for every input and select, plus a live region for copy/import announcements;
- `prefers-reduced-motion` support;
- A4 print styles that isolate the poster and hide the app chrome.

`tests/a11y.test.tsx` runs an **axe-core** WCAG A/AA scan against the rendered dashboard. Color contrast is checked separately because jsdom has no layout engine.

A Lighthouse 12 run against the production URL scored **100 Accessibility**, **96 Performance**, **96 Best Practices**, and **90 SEO**.

## Testing

```bash
npm test
```

**74 tests across 9 files:**

- `tests/date.test.ts` — IST midnight rollover, impossible dates, whole-day counts.
- `tests/triage.test.ts` — expiry boundaries, dead stock, restock math, overstock, severity ordering, custom threshold rules, store health score & recoverable cash.
- `tests/promo.test.ts` — item selection, pinned items, expired/low-stock exclusion, Hinglish tone, dead-stock combos, supplier restock WhatsApp order, margin/cost protection, all-clear fallback, discount clamping, poster text.
- `tests/qr.test.ts` — dependency-free QR matrix generation, finder/timing/dark-module checks, SVG path output.
- `tests/csv.test.ts` — quoted commas, escaped quotes, BOM, header aliases, quick-bill shorthand parsing, invalid dates, wrong column counts, row/byte caps, formula injection, negative day counts.
- `tests/security.test.ts` — AI payload validation and rate-limit windows.
- `tests/dashboard.test.tsx` — tabs, search, keyboard navigation, clipboard, print, PNG download, editable copy, margin guard, quick `-1`/`+5` stock stepper, Hinglish toggle, restock order copy, paste-bill & Quick Add entry, item deletion, dark mode toggle, shop switching, CSV import.
- `tests/topnav.test.tsx` — 6-route navigation (`Overview`, `Inventory`, `AI Triage`, `Promo Studio`, `Reports`, `Settings`), live badge count, keyboard nav, EN/HI/MR i18n, Demo/My Shop switching, and theme persistence.
- `tests/a11y.test.tsx` — axe-core scan of the rendered dashboard in WhatsApp, poster, and import-dialog views.

The production build is also part of `npm run verify`.

## Repository compliance

This repository is built for the PromptWars × TechVanza submission rules:

- exactly **one branch**, `main`;
- **under 10 MB** of tracked files;
- remote URL ends in **`.git`**;
- no `node_modules`, `.next`, coverage, or other build artifacts committed.

Run the checks locally:

```bash
npm run repo:size
npm run secrets:check
```

## Project structure

```text
app/
  page.tsx              Overview route (`/`)
  inventory/page.tsx    Inventory ledger route (`/inventory`)
  triage/page.tsx       AI Triage route (`/triage`)
  promo/page.tsx        Promo Studio route (`/promo`)
  reports/page.tsx      Reports & category breakdown route (`/reports`)
  settings/page.tsx     Settings & My Shop profile route (`/settings`)
  layout.tsx            Shared ShopProvider, TopNav shell, metadata, fonts
  globals.css           Design tokens, responsive layout, print styles
  api/promo/route.ts    Optional AI polish: validation, rate limit, timeout
components/
  ShopProvider.tsx      Shared Demo/My Shop, i18n, theme, triage & promo state
  TopNav.tsx            6-tab navbar, live AI Triage badge, EN/HI/MR, Demo/My Shop, theme
  AppShellChrome.tsx    Header, footer, toast region, ImportDialog, print sheet
  WorkspaceViews.tsx    Dedicated views for Overview, Inventory, Triage, Promo, Reports, Settings
  Dashboard.tsx         Client overview wrapper
  TriageBoard.tsx       Tabs, search, sort, accessible cards + stepper/delete actions
  PromoStudio.tsx       Channel, tone, discount, margin guard, editable WhatsApp preview
  PosterPreview.tsx     Printable A4 poster with WhatsApp QR
  ImportDialog.tsx      Native dialog, CSV + Paste bill + Quick Add ingest
  KpiCards.tsx          Value-at-risk, shelf health score, recoverable cash
  RulesNote.tsx         Explainable & tunable thresholds
lib/
  triage.ts             Deterministic rules engine
  promo.ts              WhatsApp, combo, restock and poster copy
  i18n.ts               Lightweight EN / HI / MR dictionary
  qr.ts                 Dependency-free QR SVG generator
  poster-canvas.ts      Native Canvas PNG poster exporter
  csv.ts                Safe parser, quick-bill parser, exporter, template
  ai-validation.ts      Server-side payload validation
  rate-limit.ts         In-memory AI route limiter
  sample-data.ts        Four demo shops
docs/                   README screenshots (light & dark)
tests/                  Vitest + Testing Library + axe-core
scripts/                Repo size and secret scans
```

## Limitations and next steps

- CSV imports are **session-only**; reloading restores the demo data. Persistence (IndexedDB or a POS integration) is the next step.
- The AI rate limiter is per serverless instance. A production deployment should use a shared store such as Redis or Vercel KV.
- The AI polish is intentionally optional. The deterministic core is the product; the model is a copywriting layer.
- Demo expiry dates are generated relative to the request date, so the demo always has realistic near-expiry stock.
- The next integrations would be WhatsApp Business API, POS/billing imports, and a shared owner/manager view.

## License

MIT — see [LICENSE](LICENSE).
