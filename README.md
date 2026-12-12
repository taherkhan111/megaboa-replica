# Megaboa Replica

A working replica of the [Megaboa](https://app.megaboa.com/) reputation-management app,
rebuilt from a black-box analysis of the live product — plus the analysis notes themselves.

[![CI](https://github.com/taherkhan111/megaboa-replica/actions/workflows/ci.yml/badge.svg)](https://github.com/taherkhan111/megaboa-replica/actions/workflows/ci.yml)

## Screenshots

| Dashboard | Reviews |
| --- | --- |
| ![Dashboard: KPIs, Google/Facebook source cards, goal progress and agent activity](megaboa-replica/docs/screenshots/dashboard.png) | ![Reviews: source/rating filters, AI reply generation, per-review actions](megaboa-replica/docs/screenshots/reviews.png) |

| Performance dashboard | Full Spanish UI |
| --- | --- |
| ![Performance dashboard with review statistics, goal and feedback summary](megaboa-replica/docs/screenshots/performance.png) | ![The same dashboard rendered entirely in Español](megaboa-replica/docs/screenshots/dashboard-es.png) |

## Repository layout

| Path | What it is |
| --- | --- |
| [`megaboa-replica/`](megaboa-replica/) | The replica: React 19 + Vite + TypeScript (strict), local JSON file store, REST API, Playwright e2e + axe accessibility audits. Full docs in its [README](megaboa-replica/README.md). |
| [`MEGABOA-ANALYSIS.md`](MEGABOA-ANALYSIS.md) | Black-box analysis of the original product: features, user flows, API surface, and design tokens observed during the rebuild. |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | CI: install → typecheck + bundle → i18n gate → 87 API tests. |

## Quick start

```powershell
cd megaboa-replica
npm ci
npm run dev        # web on :5173, api on 127.0.0.1:5174
npm test           # i18n gate + API suite (87 tests)
npm run test:e2e   # Playwright e2e + axe (chromium)
```

Demo login (seeded by `SEED_DEMO=1`): `demo@megaboa.com` / `demo1234`.

See [megaboa-replica/README.md](megaboa-replica/README.md) for architecture, scripts, backups,
and hosting (Cloudflare Tunnel) details.
