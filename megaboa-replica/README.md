# Megaboa Replica — Phases 1-5 (Reputation · Visibility · Content · AI Agents & Chat · Settings)

A replica of [Megaboa](https://app.megaboa.com/) (local-business reputation & visibility platform), built from the feature analysis in [`../MEGABOA-ANALYSIS.md`](../MEGABOA-ANALYSIS.md).

## Screenshots

| Dashboard | Reviews |
| --- | --- |
| ![Dashboard: KPIs, Google/Facebook source cards, goal progress and agent activity](docs/screenshots/dashboard.png) | ![Reviews: source/rating filters, AI reply generation, per-review actions](docs/screenshots/reviews.png) |

| Performance dashboard | Full Spanish UI |
| --- | --- |
| ![Performance dashboard with review statistics, goal and feedback summary](docs/screenshots/performance.png) | ![The same dashboard rendered entirely in Español](docs/screenshots/dashboard-es.png) |

## Quick start

```bash
npm install     # already done
npm run dev     # http://localhost:5173
npm run build   # typecheck + production build
npm start       # production: one port — Express serves dist/ + API on http://127.0.0.1:5174
npm test        # i18n gate (en/es parity) + API test suite (87 tests) against a throwaway store
npm run test:e2e   # Playwright e2e: signup + demo flows + axe accessibility audit (wipes e2e/store.json)
npm run tunnel  # public https://*.trycloudflare.com URL: build + npm start + cloudflared (needs cloudflared)
npm run check:i18n   # just the i18n parity gate
SEED_DEMO=1 npm run dev   # optional: seed the demo Sunny Café account instead of an empty store
```

**Fresh start:** the store ships **empty** — `server/data/store.json` has no users, businesses or reviews. Log in with your own email → onboarding → type your business name, category, Google account and locations; everything starts blank with defaults derived from your own business name. See [Fresh start](#fresh-start--your-own-businesses) below.

**Try the flow:** log in with any email + password (min 4 chars) → 3-step onboarding (password → business name → simulated Google connect) → business picker → dashboard → Reviews. Then explore **Link, Send, Contacts, Templates** in the sidebar — and open `http://localhost:5173/preview/review-link` for the public QR funnel.

## Fresh start — your own businesses

The replica is set up for running **your own businesses** with zero demo residue:

- **Empty by default** — `seedIfEmpty()` only seeds when `SEED_DEMO=1` is set; otherwise a new `store.json` boots with no users, businesses or reviews. Your first login creates your account, onboarding creates your first business, and every collection (reviews, contacts, templates, employees, GBP/website, usage, billing, team) starts empty with neutral defaults derived from your business name/category/location.
- **No fake content anywhere** — home-dashboard KPIs, per-site cards, Search Console numbers, "Your results" and contact-tag chips are all derived from your real data; the leaderboard shows an empty state until you add employees; the simulated Google connect uses **your** login email and locations you type yourself (no Sunny Café accounts or Brooklyn locations).
- **Demo account is opt-in** — `SEED_DEMO=1 npm run dev` seeds `demo@megaboa.com` with Sunny Café + Joe's Pizza and all the original demo content (useful for exploring a fully-populated app). Client-side demo content (café keywords, website/social copy) is gated on the canonical demo business id, so it never renders for your businesses.
- **Reset** — stop the dev server and delete `server/data/store.json`; the next boot recreates it empty. (Git history holds older stores if you ever want one back.)
- **Backups** — the server snapshots `store.json` hourly into `server/data/backups/` (newest 48 kept, tuned via `BACKUP_INTERVAL_MS` / `BACKUP_KEEP`), and **Settings → Backup** downloads a full `.json` export or restores one (with confirmation; `BACKUP_OWNER` can restrict this to specific accounts when hosted).
- **Bring your own reviews** — Reviews → **Add review** (manual entry) or **Import CSV** (`Reviewer Name,Source,Rating,Date,Text` — quoted commas supported, Source/Date optional, 10-point scales via `Max Rating`). Import accepts **pasted text, a file picker or drag-and-drop**, and a **sample template** downloads in one click (same on Contacts). Every review can be **edited or deleted** after the fact. Every dashboard (home KPIs, Performance, sentiment, widgets, leaderboard conversion) fills in from those reviews.

## What's implemented

### Phase 1 — core
| Area | Details |
|---|---|
| **Auth & onboarding** | Login (password + magic-link modes, forgot-password), route guards, 3-step onboarding with simulated Google OAuth + location picker, business selection screen, logout |
| **App shell** | Full Megaboa navigation IA (Reputation / Visibility / Content / AI / Settings groups), business switcher, top bar |
| **Dashboard (`/home`)** | Review statistics, per-site cards, gamified "Next Goal / Level Up", AI sentiment tab + action plan, ranking & Google performance tabs, "Your Results" KPIs, **working CSV export** |
| **Reviews (`/reviews`)** | **Add review** manually + **CSV import** (server-side parser, quoted commas, skipped-row report, **file upload / drag-and-drop** + sample template), **edit / delete** any review, All / Not replied tabs, filters, inline reply, **✦ AI reply generation**, hide-from-widgets, empty states |
| **Performance (`/reputation/dashboard`)** | 4 tabs — **Review Statistics** (aggregated/average/private-feedback stat cards, per-site cards with recommended % + TrustScore, "Next Goal / Level Up" gold card, Feedback Summary), **Sentiment Analysis** (AI report + What's going well / Areas to improve + Action Plan table), **Ranking & Competitors** (SVG competitor scatter with the 4 real quadrants, Review Score Ranking 0–10 with tier legend, Keyword & Search Area card), **Google Performance** (6 metric cards with ±% deltas from the real captured report, 30-day stacked Search/Maps bar chart, top-keyword table) |

### Phase 2A — review-request engine
| Area | Details |
|---|---|
| **Review Link (`/reputation/link`)** | Smart-link settings (threshold slider, AI suggestion, consent, branding), funnel diagram, **real QR code** (generated + PNG download), copy link |
| **Public funnel (`/preview/review-link`)** | Unguarded interactive simulation: Experience page → ≥4★ Review page / <4★ private Contact page → Thank You |
| **Contacts (`/reputation/contacts`)** | Starts **empty** (no demo data) — add manually, **CSV import** (header-mapped, validates + reports skipped), search + tag filters, delete confirm, service dates; public Opt-In submissions land here |
| **Templates (`/reputation/templates`)** | SMS/Email/WhatsApp/Telegram templates, variable insertion ({Name}, {Review Link}…), **SMS 160-char part counter**, status badges |
| **Send (`/reputation/send`)** | **Quick Requests**: pick contacts + template → live preview → **WhatsApp / Email deep links** (wa.me and mailto prefilled with the customer's name + your review link — you press send in WhatsApp/your mail app; each hand-off is logged to history) → in-app send → history. **Campaigns**: 5-step wizard (name/channel → list → template → schedule + **drip mode** → preview) → scheduled campaigns table with delete. Both lists start empty — history only records what you actually send |

### Phase 2B — widgets, people & public pages
| Area | Details |
|---|---|
| **Widgets (`/visibility/widgets`)** | 4 display types (Carousel / Grid / Pop-up / Badge) with **live preview**, source & rating filters, embed code with copy button |
| **Employees (`/reputation/employees`)** | Team list with visits / attributed reviews / conversion, **personal review links + per-employee QR codes**, add/edit/delete, detail page with period filters + attributed reviews |
| **Leaderboard (`/reputation/leaderboard`)** | Rank by visits / reviews / conversion, 4 periods, medals, **public shareable view** (`/preview/leaderboard` with podium) |
| **Opt-In (`/reputation/opt-in`)** | Page builder (title, subtitle, button, thank-you, required fields), **QR code**, rules toggles |
| **Public opt-in (`/preview/optin`)** | Working sign-up form — submissions **create a real Contact tagged Newsletter**, optional redirect to the review link |

### Phase 3 — visibility
| Area | Details |
|---|---|
| **Maps Ranking (`/visibility/maps-ranking`)** | 7×7 **geo-rank grid** — deterministic per keyword + radius + month (monthly snapshots), position pins with hover tooltips, your-business marker, real legend copy (Top 1-3 = 60-70% of clicks…), avg position + per-bucket counts, report-settings note |
| **Profile (`/visibility/profile`)** | Google Business Profile editor with 5 tabs: **Info** (name/category/description/phone/address), **Photos** (categorized grid + upload/delete), **Hours** (regular per-day + special hours), **Services** (CRUD w/ pricing types), **Booking** (links, types, one Featured) — dirty-state "Publish changes" → "Up to date ✓" |
| **Website (`/visibility/website`)** | **Editor tab**: 3 templates, 10 themes, 12 reorderable/toggleable sections with **live preview**. **Publish tab**: subdomain + indexing toggle, **custom domain CNAME verify flow** (simulated), SEO meta with 60/160-char counters, custom head code, Search Console (clicks/impressions/position sparkline + queries/pages tables), Check Speed / Check Schema |
| **Public site (`/preview/website`)** | Renders the configured site exactly as built — cover, photos, services, reviews, hours, map, FAQ, contact form, blog, footer |
| **AI Ranking (`/visibility/ai-ranking`)** | ChatGPT / Gemini / Perplexity / Grok candidate lists per keyword+radius (deterministic monthly snapshots), your rank or "Not ranked" badge, **"Why am I ranked here?" / "Why am I not ranked?"** drawers, AI Rank Analysis Settings dialog → "next monthly report" toast |
| **Future routes** | Any route not yet promoted shows a documented placeholder with its target phase |

### Phase 3 — content / social
| Area | Details |
|---|---|
| **Social (`/social`)** | 5-step composer — **Type** (Post/Reel/Story/Carousel) → **Platforms** (FB/IG/Google with real per-platform specs) → **Media** → **Description** (char counters, ✦ AI suggest) → **Schedule** (now/date) with live phone preview; posts table with status badges, delete-confirm. Google+Story correctly fails with **P03** error. Reviews → **Share** jumps into the composer with a pre-filled caption banner |

### Phase 4 — AI agents & chat
| Area | Details |
|---|---|
| **AI Agent hub (`/ai-agent`)** | 4 agent cards (SEO / Social / GEO / Auto Campaigns) with enabled badges, per-agent switcher routed through `/ai-agent/:agent`, tab bar per agent |
| **SEO Agent** | **Setup**: enable + override-manual toggles, tone (12 options w/ descriptions), length, language, rating threshold, keyword chips, ≤500-char instructions. **Bulk Reply**: start/stop job with **max 5/day** Google-safe cap, live `n/5` progress bar, eligible-review count, status machine (stopped → in progress → completed). **Feed**: per-agent activity stream |
| **Social Agent** | **Setup**: platforms, Post/Story/Both, caption tone/length/frequency (1d/3d/7d/14d/1m), language, rating threshold, instructions. **Feed** |
| **GEO Agent** | **Topics**: CRUD + ↑/↓ reorder + remove-with-ack. **Setup**: auto-approve, share-on-social, image style (incl. "From library"), no-cover toggle. **Publish**: hosted/custom domain, **embed snippet** (`blog.sunny-cafe.megaboa.site`), articles table with Publish / Don't-publish confirm + reader overlay. **Library**: photo dropzone (validation, 512×512 crop), used/un-used badges, delete |
| **Auto Campaigns** | **Setup**: channels (SMS/Email/WhatsApp/Telegram), contact list, template, trigger (added/service date), delay with **≥15 min guard** |
| **Chat (`/chat`)** | Sidebar with recent conversations, rename dialog, delete confirm, suggestion chips, image attachments (≤3), and the **run-state machine** — queued → is_thinking → generating → completed, plus `waiting_for_tool_approval` → `running_tool` with a **tool card** (approve/deny) for actions like `bulk_reply_reviews`, `share_review_to_social`, `generate_blog_article`. Stats answers read live business data |
| **Home card** | "Agent Activity" now streams the latest AI actions with links into each agent |

### Phase 5 — Settings
| Area | Details |
|---|---|
| **Shell (`/settings`)** | Nested routes with a sticky sub-nav side bar — Limits, Locations, Billing, Account, QR Code, Integrations, Notifications, History, Automate, Team, Log out |
| **Limits** | 4 monthly quota cards (SMS / Email / WhatsApp / AI Tokens) with progress meters, % badges, "resets on the 1st" info, and the **Track Your Usage** alert linking to History. Quotas come from the active plan; usage is live — quick requests consume channel quotas, AI actions consume tokens |
| **Billing** | Available credits + **Add funds** ($10 → 1,000 credits), Stripe **Billing Portal** card, **Free/Paid Plans** tabs with the real plan catalog from the app bundle (**Bronze $9** 2loc · 5/50/15/100k, **Silver $29** 5loc · 20/100/50/100k, **Gold $49** 10loc · 100/1000/150/1M + invented Free tier), plan-change confirm dialogs, coupon form (`WELCOME10`/`SAVE20`/`MEGABOA50`, real invalid-coupon error copy) and the full **How billing works** FAQ |
| **Account** | **Access** (name/language/password with match validation), **Billing Info** (contact + address + business legal sections), **API Key** (masked key with reveal/copy/regenerate, copyable **Business ID**, API-doc link) |
| **Locations** | "Your Locations" sidebar + count badge, add flow **plan-gated** by the plan's location limit (max-location dialog with billing-portal copy), channel/integration matrix (review sites · social · 1-way/2-way SMS · WhatsApp), copyable **Location ID**, edit-name + checkbox delete confirm, 2-way SMS toggle with dedicated number |
| **Integrations** | Review Sites / Social Media / Text Channels tabs; URL-connect sheets for sites, **WhatsApp** (Facebook login dialog), **SMTP** (Server/Auth/Sender sections + disconnect), **Twilio** (Account/Sender + opt-out notice + disconnect) — all with the real connect/disconnect/checkbox copy |
| **Notifications** | 15 event toggles with real titles/descriptions, **Browser Notifications** card (per-device + test button), notification email list (≤5 addresses, add/remove) |
| **History** | **Messages**/**AI** tabs, filters sheet (contact, channel, category, date range), message status details dialog, AI feature map with token counts — rows are written live by quick requests, AI replies and chat turns from earlier phases |
| **Automate** | Your Keys (API key + Business ID), API Docs, Zapier (7,000+ apps) and Google Sheets cards |
| **QR Code** | Live review-link QR (canvas via `qrcode`), Kiosk Mode, Download PNG, copy link, Canva template card |
| **Location reconciliation** | `/location-reconciliation` after a plan change leaves the account over its limit — Reduce Locations (inline delete until within limit) or Upgrade Plan |

## Multi-business & data isolation

- **Add business** — the picker (`/choose-business`) has an **+ Add another business** button with a form (name, category, Google account, locations). The new business is created, selected and dropped straight into an empty `/home`.
- **Scoped storage** — every localStorage data key is suffixed with the active business id (`mb.gbp#biz_123`, …) through `src/lib/scope.ts`; legacy unscoped keys are migrated once to the first business. Auth, the business list and reviews no longer live in localStorage — the API owns them (`server/data/store.json`, user-scoped sessions + `businessId`-keyed reviews).
- **Demo seed is opt-in** — with no flag the store boots **empty** and nothing demo appears anywhere; `SEED_DEMO=1` seeds the original demo account (demo@megaboa.com) with Sunny Café + Joe's Pizza, their reviews, templates, employees, GBP profile, website, café copy and Phase 5 Settings data (usage meters, Gold plan, credits, history rows, team staff, notification emails). Client demo content (café keywords, website/social copy, demo KPI cards) is gated on the canonical demo business id, so your businesses never render it. Every business you create starts **completely empty**: no reviews, contacts, templates, employees, posts, GBP/website demo content, usage, billing history or team members (each new business gets the neutral Free plan with 0 usage). Defaults (review-link URL, opt-in URL, website subdomain/meta, maps keywords, AI-ranking name, social captions, website copy) are derived from the new business's own name/category/location.
- **Clean switching** — changing the active business clears the TanStack Query cache (`main.tsx` subscription), so nothing bleeds between businesses. Verified in the browser: each business keeps its own reviews/templates/GBP/website/social data, contacts stay `All (0)` everywhere, and a template written on one business never appears on the other.

## Architecture

```
server/
  index.ts               # Express API (:5174) — routes + error handler + first-boot seed
  store.ts               # JSON-file store (server/data/store.json), atomic writes
  backups.ts             # hourly rotating store backups → server/data/backups/ (env-tuned, skipped in tests)
  seed.ts                # opt-in demo seed (SEED_DEMO=1): demo user + both businesses + Sunny Café reviews —
                          # skipped by default so a fresh store boots empty; plus the Phase 2/2B backfill
                          # (templates/employees initialized empty for every non-demo business)
  routes/auth.ts         # POST login · magic-link · verify · logout, GET session (bearer tokens)
  routes/businesses.ts   # GET/POST/PATCH — scoped to the signed-in user
  routes/reviews.ts      # GET · create · CSV import · edit · delete · reply · delete-reply · toggle-visibility · ai-reply
  routes/util.ts         # ownedBusiness / requireBusinessId helpers (per-user business checks)
  routes/contacts.ts     # GET · upsert · delete · POST /import (server-side CSV parser)
  routes/templates.ts    # GET · save · delete
  routes/campaigns.ts    # campaigns GET · create · delete + quick-requests GET · send
  routes/reviewlink.ts   # GET (computed default per business) · PUT (persist settings)
  routes/employees.ts    # GET · upsert · delete (seeded for the demo business only)
  routes/widgets.ts      # GET (neutral default) · PUT widget settings
  routes/optin.ts        # GET (computed default per business) · PUT · POST /submit (public form)
  routes/visibility.ts   # rank-analysis + AI ranking (stateless) · GET/PUT gbp · GET/PUT website · social-posts CRUD
  routes/agents.ts       # agent-settings · topics · articles · activities · library · bulk-reply · conversations · chat/plan
  routes/settings.ts     # limits · usage · billing · account · team · notifications · history · integrations · locations-ex
  routes/backup.ts       # GET full-store export (attachment) · POST restore · BACKUP_OWNER gate
  routes/performance.ts  # competitor scatter + Review Score ranking · Google 30-day performance report
scripts/
  dev.mjs                # runs API (tsx watch) + Vite together with [api]/[web] prefixed output
  check-i18n.mjs         # i18n parity gate: en/es twins, key paths, {{placeholders}}, t() refs resolve
src/
  App.tsx                 # router + auth guards (createBrowserRouter), lazy-loaded routes
  main.tsx                # providers: QueryClient, Toast, Router
  i18n.ts                 # i18next bootstrap — auto-discovers src/locales/{en,es}/*.json (en + es), persisted language switch
  store/auth.ts           # zustand + persist (session w/ token, businesses, active business)
  lib/http.ts             # fetch wrapper — bearer token, ApiError with status
  lib/scope.ts            # per-business localStorage scoping, legacy migration, name/slug helpers
  lib/coreApi.ts          # Phase 1 API client (auth, businesses, reviews → HTTP)
  lib/engagementApi.ts    # Phase 2 API client (contacts, templates, campaigns, quick requests, review link → HTTP)
  lib/peopleApi.ts        # Phase 2B API client (employees, widget settings, opt-in settings → HTTP)
  lib/visibilityApi.ts    # Phase 3 API client (rank grid, GBP profile, website, AI ranking, social posts → HTTP)
  lib/rankData.ts        # pure deterministic rank/AI generators shared by the client and the server
  lib/agentApi.ts        # Phase 4 API client (agent settings · topics · articles · feed · library · bulk reply · chat → HTTP)
  lib/settingsApi.ts      # Phase 5 API client (limits, billing, team, account, notifications, history, integrations, location extras → HTTP)
  lib/plans.ts            # pure plan catalog (Free/Bronze/Silver/Gold) shared by the client and the server
  lib/performanceApi.ts  # Performance dashboard API client (competitor market, Google 30-day performance → HTTP)
  lib/performanceData.ts # pure deterministic Performance generators (competitors, Google report, Search Console queries) shared with the server
  data/seed.ts            # demo reviews + DEMO_BUSINESS_ID (shared with the API seed / client demo gates)
  data/seedEngagement.ts  # demo templates (server-side, demo business only — contacts/campaigns start EMPTY)
  data/seedPeople.ts      # demo employees + leaderboard periods
  components/AppShell.tsx # sidebar + topbar layout (validates the session on mount)
  components/ui.tsx       # toast, stars, avatar, spinner
  pages/                  # Login, Onboarding, ChooseBusiness, Home, Performance, Reviews, Send, Contacts,
                          # Templates, ReviewLink(+Preview), Widgets, Employees, Leaderboard(+Preview),
                          # OptIn(+Preview), MapsRanking, AiRanking, Profile, Website(+Preview),
                          # Social, AiAgent, Chat, agentTabs(Feed/Topics/Publish/Library),
                          # settings/ (Layout + Limits, Locations, Billing, Account, QR Code,
                          # Integrations, Notifications, History, Automate, Team, Reconciliation)
  styles/                 # tokens.css (design system vars), global.css
```

- **Stack:** React 19 · Vite · TypeScript (strict) · TanStack Query · Zustand · react-router v7 · i18next · qrcode · Express (API)
- **Design:** Megaboa design tokens (`--ds-*`) + brand olive (darkened to `#567f24`/`#4a751d` so every text usage passes WCAG AA 4.5:1), Inter, pill buttons, card layout
- **Run:** `npm run dev` starts **both** the Express API (`:5174`) and Vite (`:5173`, proxying `/api`); `npm run server` / `npm run dev:client` run them individually. `npm run build && npm start` runs the **production** build on one port — Express serves `dist/` with an SPA fallback (plus JSON 404s for unknown `/api` paths). Data persists in `server/data/store.json` (delete it while the server is stopped to reset to an empty store; `SEED_DEMO=1` seeds the demo account on the next boot instead).
- **Test:** `npm test` first runs the **i18n parity gate** (`scripts/check-i18n.mjs`, also standalone as `npm run check:i18n`): every `src/locales/en/<ns>.json` must have an `es` twin with identical key paths and `{{placeholder}}` sets, and every `t("ns.key")` literal in `src/` must resolve — so locale drift or a raw key can never ship. It then boots the API on `:5199` against a **throwaway store** (`STORE_PATH` in a temp dir, booted with `SEED_DEMO=1`) and exercises every endpoint family — auth, businesses, reviews (read/create/edit/delete/CSV-import), contacts/templates/campaigns/quick-requests/review-link, employees/widget/opt-in, visibility, agents, settings, backup (export/restore) and performance — happy paths **plus validation/error branches** (87 tests, including a second invite-only server instance exercising the `SIGNUP_ALLOWLIST` gate, a third with a tiny `AUTH_RATE_LIMIT_*` budget exercising the 429 rate limiter and a fourth with a tiny `SESSION_TTL_MS` budget proving session expiry and sliding renewal). The canonical `store.json` is never touched; the temp dir is removed on exit.
- **E2E + accessibility:** `npm run test:e2e` runs **Playwright** (`playwright.config.ts`, `e2e/`) against a dev pair it boots itself on `:5173/:5174` (`e2e/start-server.mjs` preflights the ports, wipes `e2e/store.json`, seeds `SEED_DEMO=1`): a fresh-signup flow (password → business → simulated Google connect → add + CSV-import reviews → derived dashboard), the demo account (populated dashboard, **empty contact book**), and an **axe-core audit** of `/home`, `/reviews`, `/reputation/contacts`, `/reputation/send` and `/settings/limits` that fails on any **critical or serious** violation (contrast, unnamed controls, landmarks). Design tokens were darkened to `rgba` grays/`#4a751d` greens specifically so the audit passes — placeholders and sidebar group titles included. Traces land in `test-results/` (gitignored).
- **Backend status:** **Every mock family is now real HTTP** — all six phases plus the final Performance dashboard: Phase 1 (auth · businesses · reviews), Phase 2 (contacts · templates · campaigns · quick requests · review link), Phase 2B (employees · widget settings · opt-in settings), Phase 3 (rank analysis · AI ranking · Google Business Profile · website · social posts), Phase 4 (agent settings · GEO topics/articles · activity feed · cover library · bulk reply · chat planner), Phase 5 (limits · billing · account · team · notifications · history · integrations · location extras) and Performance (competitor scatter · Review Score ranking · Google 30-day report · AI sentiment report) — bearer sessions, magic links, server-persisted replies and engagement data, user-scoped business lists, AI reply generation on the server, CSV import parsed server-side, per-business defaults computed on read, opt-in submissions creating the Newsletter contact on the server, deterministic rank grids/AI rankings/chat plans/competitor markets/Google reports/sentiment reports generated on the server, and quick-send / AI actions logging into Settings → History + channel usage **on the server**. No `src/lib/*.ts` mock backends remain; every client goes through `lib/http.ts`.
- **Code splitting:** `src/App.tsx` wraps every route in `React.lazy` + `Suspense` (spinner fallback); guards and the app shell stay eager.
- **i18n:** the whole UI translates between **English and Español** (i18next). Every `src/locales/{en,es}/<ns>.json` file is auto-discovered by `import.meta.glob` as a namespace addressed with `t("<file>.<key>")`; missing keys fall back to English, then to the key. **Settings → Account → Language** switches the interface instantly and persists across reloads (`localStorage`, `megaboa.language`), and the label is sent along the next account save. Deliberately left English: API/server error strings, demo seed content (seed reviews, KPI labels), and Team members' per-member notification-language values (data, not UI).
- **Note:** mutations `cancelQueries` before `setQueryData` to avoid pending-fetch races.
- **CI:** `.github/workflows/ci.yml` (repo root) runs two parallel jobs on every push/PR, on Node 26: **verify** — `npm ci` → `npm run build` (`tsc --noEmit` over `src/`, `server/`, `e2e/` and the config files + bundle) → `npm test` (i18n gate + API suite); and **e2e** — `npm ci` → Playwright chromium install → `npm run test:e2e` (fresh-store suite + axe audit). Locally, run `npx playwright install chromium` once before `npm run test:e2e`.

## Hosting - Fly.io (always-on)

The repo ships a `Dockerfile` + `fly.toml` for a permanently-on deployment at `https://megaboa-replica.fly.dev` — no PC running, JSON store on a persistent volume.

**One-time setup** (~5 min, free account):

1. Register at https://fly.io/dashboard/register and **add a credit card** under Billing. The Free plan then grants **$5 of usage every month** — this app's footprint is ≈ **$2.34** (256MB Machine $2.19 + 1GB volume $0.15 + $0.02/GB traffic), so it's charged **$0**. Without a card you only get a one-time $1 credit that expires in 7 days (and Machines stop after 5 minutes of runtime).
2. Install and log in:
   ```bash
   winget install --id Fly.io.flyctl   # macOS: brew install flyctl
   fly auth login                      # opens the browser
   ```
3. Create the app + volume, then deploy:
   ```bash
   fly apps create megaboa-replica
   fly volumes create data --region sin --size 1
   fly deploy --ha=false               # 1 Machine (the default would be 2)
   ```
4. Open the `https://megaboa-replica.fly.dev` URL that `fly deploy` prints.

**What the config does:** `fly.toml` builds the `Dockerfile` (multi-stage: `npm run build` → production deps only), binds `HOST=0.0.0.0:8080`, mounts the `data` volume at `/data` (`STORE_PATH=/data/store.json`, hourly backups alongside at `/data/backups/`), health-checks `GET /api/health` every 30 s, and keeps `min_machines_running = 1` so the app never sleeps. Region is `sin` (Singapore) — Fly has no India region.

**Before sharing the URL:**

```bash
fly secrets set SIGNUP_ALLOWLIST=you@example.com BACKUP_OWNER=you@example.com
```

A fresh volume boots an **empty store** (sign up and import your own data — see "Fresh start" above). To ship the demo account instead, add `SEED_DEMO=1` to `[env]` in `fly.toml` before the first deploy.

Redeploy after code changes with `fly deploy --ha=false`; watch logs with `fly logs`. If monthly usage ever exceeded the $5 allowance the org would flip to pay-as-you-go automatically — for this footprint that would take ~6 TB of traffic in a month.

## Hosting - Cloudflare Tunnel

Run the replica on a public URL without opening a single firewall port. Two modes:

### Named tunnel — stable URL (recommended for sharing)

```bash
# once per machine — a browser window opens: pick your domain's zone, click Allow
cloudflared tunnel login

# first run: creates the tunnel, routes DNS, writes .cloudflared/config.yml
TUNNEL_HOSTNAME=megaboa.example.com npm run tunnel:named

# every run after that — config exists, nothing to answer
npm run tunnel:named
# [tunnel] local:  http://127.0.0.1:5174
# [tunnel] public: https://megaboa.example.com
```

`scripts/tunnel-named.mjs` checks the origin cert from `cloudflared tunnel login`, then on first run auto-creates the tunnel (`tunnel create`, reusing an existing tunnel of the same name), routes `CNAME <hostname> → <tunnel-id>.cfargotunnel.com`, and writes a project-local `.cloudflared/config.yml` (**gitignored** — it points at the tunnel credentials, never commit them). It then starts the production server and runs the tunnel against it, announcing the public URL once the connection registers. The hostname must be a subdomain of a zone on the same free Cloudflare account, and the URL **never changes between runs**. Ctrl+C tears down both processes together.

### Quick tunnel — temporary URL

```bash
npm run tunnel
# [tunnel] no dist/ build found - running `npm run build` first...   (only when needed)
# [api] serving .../dist
# [api] listening on http://127.0.0.1:5174
# [api] signup open - set SIGNUP_ALLOWLIST=a@b.c to restrict who can create accounts
# [tunnel] local:  http://127.0.0.1:5174
# [tunnel] public: https://<random>.trycloudflare.com
```

`scripts/tunnel.mjs` builds the SPA if `dist/` is missing, starts the production server (`npm start` semantics: Express serves `dist/` **and** `/api` on one port) and opens a **cloudflared quick tunnel** to it. The public URL is printed on stdout and changes every run; Cloudflare terminates TLS in front, and the app itself stays bound to `127.0.0.1` — the port is never reachable directly. A brand-new URL needs **~1 minute to start resolving in DNS** before the first load succeeds. Ctrl+C tears down both processes together.

Install `cloudflared` once:

| OS | Command |
| --- | --- |
| Windows | `winget install --id Cloudflare.cloudflared` |
| macOS | `brew install cloudflare/cloudflared/cloudflared` |
| Linux | [downloads page](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) |

**Before sharing the URL**, lock the deployment down with env vars (read per request by the API, so they can be changed between runs):

- `SIGNUP_ALLOWLIST="you@example.com"` — only these addresses may **create** an account: password login, magic-link request and magic-link verify all return `403 Invite-only deployment…` for anyone else. Existing accounts keep working. Unset = open signup (local/dev default).
- `BACKUP_OWNER="you@example.com"` — only these signed-in accounts may export or restore the whole store. Unset = any signed-in user.
- `AUTH_RATE_LIMIT_MAX=20` / `AUTH_RATE_LIMIT_WINDOW_MS=900000` — per-client attempt budget shared by login, magic-link and verify (defaults: 20 attempts / 15 min). Beyond it the API answers `429` with `Retry-After`, so credential brute force and magic-link spam are throttled per visitor. Behind the tunnel the real IP comes from Cloudflare's `CF-Connecting-IP` header (direct/loopback use falls back to the socket address; `X-Forwarded-For` is never trusted).
- `SESSION_TTL_MS=604800000` — session lifetime (default 7 days). Sessions **slide** on activity (at most one store write per hour per active session) and expire when idle; expired tokens fail closed and are purged on first use. Settings → History → **Account activity** shows the sign-in/magic-link/sign-out trail and offers **Sign out all devices** (`POST /auth/logout-all` revokes every session for the account in one call).

```bash
SIGNUP_ALLOWLIST=me@example.com BACKUP_OWNER=me@example.com npm run tunnel:named
```

Data lives in the single JSON store (`server/data/store.json` locally, `/data/store.json` on Fly), backed up hourly next to it (`backups/`); export it from Settings → Backup. For always-on hosting instead of a PC-resident tunnel, deploy to Fly.io (section above) or point any reverse proxy / container host at `npm start` — nothing else in the app changes.

## Roadmap

All five phases are implemented, and the last placeholder — the **Performance dashboard** (`/reputation/dashboard`) — is now a real page with all four tabs. The bundle is **route-code-split**: every page loads as its own chunk (main entry 845 kB → 347 kB, ~109 kB gzip — the en + es locale namespaces live in a dedicated `locales` chunk loaded in parallel, 1,811 keys × 2 languages; page chunks stay 1–40 kB). **Every API family is live on the Express backend** (`server/`) behind bearer sessions: `auth · businesses · reviews · contacts · templates · campaigns · quick requests · review link · employees · widgets · opt-in · rank-analysis · ai-ranking · gbp · website · social-posts · agent-settings · topics · articles · activities · library · bulk-reply · conversations · chat-plan · limits · usage · billing · account · team · notifications · history · integrations · locations-ex · performance/competitors · performance/google · performance/sentiment` — with all clients migrated to `lib/http.ts` and no mock backends left.

**Nothing fake is ever seeded** — outside the opt-in `SEED_DEMO=1` account, no reviews or demo people exist anywhere. Contacts, campaigns and quick requests stay empty on purpose: add your own via CSV import or the public Opt-In page, and reviews via **Add review** / **Import CSV** on the Reviews page.
