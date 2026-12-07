# Megaboa — App Analysis & Replica Guide

> Source: `https://app.megaboa.com/` (React SPA, hash router `#/...`), backend `https://server.mylocalbusiness.io/`.
> Analysis based on the production JS bundle, embedded i18n strings (40 namespaces), and ~180 discovered REST endpoints.
> Extracted UI-string corpus: `C:\Users\Taher Khan\AppData\Local\Temp\opencode\megaboa\ns\`

---

## 1. What Megaboa Is

A **white-label local-business marketing platform** (agency SaaS) for SMBs with physical locations. It combines four value props:

1. **Reputation** — aggregate reviews from Google/Facebook/Yelp/Booking/Tripadvisor/etc., get AI replies, drive new reviews via a smart review link + QR + SMS/Email/WhatsApp campaigns.
2. **Visibility** — track Google Maps local rank grid, AI-assistant visibility (ChatGPT/Gemini/Perplexity/Grok), manage Google Business Profile, host a website + blog.
3. **Content/Social** — auto-share best reviews to socials, publish posts (FB/IG/Google), AI blog articles.
4. **AI Agents** — always-on automations (SEO Agent = auto review replies, Social Agent = auto share reviews, GEO Agent = auto blog articles, AI Auto Campaigns) + a general AI Chat with tool-calling.

It runs on a shared platform (`mylocalbusiness.io`, related to "Climbo") with per-brand theming (logo, colors loaded from `cdn.mylocalbusiness.io/.../theme/`), i18n in 30+ languages, and "Powered by" badges.

---

## 2. Tech Stack (confirmed from bundles)

| Layer | Tech |
|---|---|
| Frontend | React + Vite, `react-router-dom` **createHashRouter** (`#/login`, `#/home`, ...) |
| Server state | TanStack Query (`mutationKey`s visible) |
| Client state | Zustand |
| Styling | Custom design-system CSS vars (`--ds-*`), CSS modules/Tailwind-like utilities |
| Charts | ECharts (+ scatter/quadrant charts); geo rank grid map (polygon overlays) |
| Editor | TipTap (rich text for articles/templates) |
| i18n | i18next, `locales/{lang}/common.json`, 30+ locales, `{{var}}` interpolation |
| Backend | REST `server.mylocalbusiness.io` (axios), media on `cdn.mylocalbusiness.io`, widgets on `embed.mylocalbusiness.io/widgets/` |
| Integrations | Google OAuth (Business Profile), Facebook/Instagram/LinkedIn/TikTok/WhatsApp, Stripe (billing), Twilio (2-way SMS), SMTP (own-domain email), web push, Search Console, Zapier "AI Connector", API docs (readme.io) |

### Design tokens (default theme)
```
--ds-main-green: #33b074;  --ds-main-green-dark: #27875a
--ds-primary: #1d1d1f;     --ds-background: #f8f9fa
--ds-azure: #205c88;       --ds-secondary: blue gradient
--ds-corners: .5rem;       font: Inter variable; buttons/inputs h: 1.875rem
```
Brand themes (like Megaboa's olive green `#6a9e2e`-ish login) come from the per-agency theme endpoint.

---

## 3. Information Architecture (route map)

```
#/login | #/send-email | #/auth | #/onboarding | #/choose-your-business
#/home                                — Dashboard (Welcome back, {brandName})
#/chat, #/chat/conversation/:id       — AI chat
#  REPUTATION (nav: "Performance")
/reputation/dashboard                 — overview: Review Stats / Sentiment / Ranking&Competitors / Google Performance
/reputation/dashboard-summary, /reputation/sentiment, /reputation/feed, /reputation/feed/:reviewId
/reputation/employees, /reputation/leaderboard, /reputation/analytics
/reputation/link                      — review-link funnel builder (Experience→Review/Contact→Thank You, Kiosk, AI Suggestion)
/reputation/send                      — Quick Request vs Mass Campaign (+ drip)
/reputation/templates, /contacts, /tags, /auto-send, /opt-in
/reputation/seo-agent                 — SEO Agent card
#  ENGAGEMENT: /reviews, /feed (share to social), /templates, /link
#  VISIBILITY
/visibility/dashboard, /visibility/dashboard-summary, /visibility/maps-ranking, /visibility/ai-ranking,
/visibility/performance, /visibility/profile (+ /updates = GBP posts), /visibility/website, /visibility/widgets,
/visibility/geo-agent
/seo-agent (AI), /geo-agent, /social-agent, /content, /social-post-customization, /social
#  CONTENT: /content/dashboard, /content/social-agent, /content/social-post-customization, /social
#  SETTINGS
/settings, /settings/limits, /settings/locations, /settings/billing (+ /plan, /:planId, /unpaid),
/settings/account, /settings/integrations, /settings/notifications, /settings/history, /settings/team,
/settings/automate, /settings/qr-code, /location-reconciliation
/misc: /dashboard, /analytics, /employees/:id, /website, /widgets, /profile, /automate,
       /pricing, /optin, /qrcode, /preview, /test, /*
```

---

## 4. Feature Modules (detailed)

### 4.1 Onboarding / Auth
- Login: email+password, **magic link** ("Send link"), forgot/reset password.
- Sign-up: `Sign Up to {planName}` (email, password, confirm) — plan picked before signup.
- Onboarding 3 steps: ① set password → ② add first business (name) → ③ connect Google (OAuth → select account → select locations).
- Business/location pickers for multi-business accounts; "Restart onboarding".
- Google errors G01–G09 (unverified business, no location…), location errors L01.

### 4.2 Reputation / Reviews core
- **Aggregated review feed**: sources Google + Facebook + private feedback + ~20 importable review sites (Yelp, Booking, Tripadvisor, Airbnb, Trustpilot, Apple Maps…; 5- and 10-star scales normalized).
- Tabs: All / Not replied. Filters: type (public/video/private), source, reviewer name, min/max rating, answered status.
- Per-review: inline reply, **Generate AI reply** (copy/paste flow w/ history), edit/delete, **Share** to social, hide from widgets, assign to employee, delete.
- **Private feedback**: negative-experience path replies via email directly.
- **Review Link funnel** (the growth engine): custom URL + QR; flow = Experience page → (high rating) Review page / (low rating) Contact page → Thank You; video testimonials; kiosk mode; custom rating widget (stars/faces/thumbs), 5 custom evaluation criteria, AI Review Suggestion (AI drafts review text w/ keywords), custom integrations (any review-site URL), branding toggle.
- **Employee attribution**: employees with photo/aliases, personal review links + QR; visits, attributed reviews, conversion rate (week/month/all-time/custom).
- **Leaderboard**: internal + **public link**; rank by visits / reviews / conversion.
- **Widgets**: Carousel / Grid / Pop-up / Badge + embed code; filters by source/rating/type; "Leave a Review" button; disable branding.
- **Sentiment (AI)**: feedback summary paragraph + What's Going Well / Areas to Improve / **Action Plan** (short/medium/long × priority) — monthly.

### 4.3 Requests (engagement campaigns)
- **Quick Request**: one-off invite (name/phone/email rows, quiet hours 9PM–11AM recipient-local).
- **Mass Campaign**: stepper → name → channel → contact list (Not Contacted/All/Contacted) → template → schedule → optional **drip** (every N min/hr/day, spread ≤30 days, ≥15 min interval) → preview → send.
- **Templates**: channels SMS / Email / WhatsApp / Telegram; variables `{Name, Review Link, Opt-Out Link, Location Name}` with insert limits; image rules (MMS US/CA, WhatsApp Meta template); link shortener; **reminders** (N days after); SMS 160-char counter; approval status; validation codes T01–T06.
- **Contacts**: CRUD, per-contact quick send, **Service Date/Time** (schedule request after service), CSV bulk import (First/Last/Phone/Email/Service Date/Time/Tags), opt-in link + QR.
- **Tags**: colored tags, CSV-assigned, contact counts.
- **Opt-In page**: public builder (Main + Thank You pages), require phone/email, redirect-to-review-link option; submissions auto-create contacts.
- **Auto-Send**: "send template to newly added contacts after delay from add-date or service-date."
- History/Message statuses: Not sent→Sent→Delivered/Failed… (Bird SMS docs linked), per-message failure codes.

### 4.4 Visibility
- **Maps Ranking — Local Rank Tracker**: geo grid map, keyword + radius, position legend (Top 1–3 = 60–70% of clicks … 21+), "settings affect next month's report" (monthly snapshots). Endpoint family `/rank-analysis/{months,params}`.
- **AI Ranking**: visibility in ChatGPT / Gemini / Perplexity / Grok (+Claude in usage log) for keyword+radius, per-provider ranked candidates with **"Why am I ranked here?"** explanations. `/ai-rank-analysis/*`.
- **Performance**: Competitor Analysis scatter (x=#reviews, y=rating; quadrants Market Leader / Hidden Champions / Low Visibility / Reputation Risk); Review Score Ranking (0–10).
- **Listing (Google Business Profile editor)**: tabs Info / Photos / Attributes / Services / Booking; hours + special hours; GBP posts ("Updates"); media upload; last-month metrics (call/website clicks, directions, impressions) + MoM deltas; keywords "people find you with" with search volume.
- **Profile Updates wizard**: topic (News/Event/Offer/Alert) → title/description/photo → offer fields (coupon, URL, terms) / event schedule → CTA button → optional schedule → states Live/Processing/Scheduled/Rejected.
- **Website builder**: Editor tab (3 templates: Modern/Elegant/Social; 10 themes: Stone, Ink, Mint, Azure…; reorderable sections: Top bar, Cover, Photos, Services, Reviews, Blog, Hours, Map, FAQ, Contact form, Custom HTML…) + Publish tab (hosted subdomain or **custom domain** w/ CNAME verify + cert status; SEO meta title/description counters; custom head code; Search Console → clicks/impressions/position + queries/pages tables; Check Speed / Check Schema).
- **Widgets** (visibility): embeddable review widgets (same 4 types) + filters.

### 4.5 Content / Social
- **Social publishing wizard**: type (Post/Reel/Story/Carousel) → platforms (Facebook, Instagram, Google; TikTok via share flow) → media w/ strict per-platform specs → description → optional schedule → publish. Drafts + scheduled list + rich platform error codes (F04/I03/P01–P07).
- **Share review → social** (feed): post type, caption with `{{reviewerName}}/{{comment}}`, schedule, TikTok privacy/duet/stitch/disclosure options.
- **Post customization templates**: Image/Video; styles Modern/Professional/Social; background music; opening/closing lines with `{name}`; background photos (from GBP or upload); Disable Branding.
- **AI agents**: see 4.6.

### 4.6 AI Agents & Chat
- Page "AI Agent" tabs: **Topics · Setup · Publish · Feed · Bulk Reply · Library**.
- **SEO Agent**: auto-replies to Google reviews (tone/length/language, rating threshold, keywords, notes ≤500 chars, "override manual"); **Reply to past reviews** bulk job (start/stop, progress, **max 5/day** Google rate limit); statuses stopped/pending/inProgress/completed/failed/completedWithErrors.
- **Social Agent**: auto-shares best reviews w/ AI captions (platforms, post type Post/Story/Both, tone/length/frequency e.g. 1d/3d/7d/14d/1m, rating threshold).
- **GEO Agent**: auto blog articles from reviews; topics strategy (title+description, reorder); auto-approve toggle; publish to hosted/custom domain (`blog.yourdomain.com`) or embed script/iframe; cover images (AI style: photorealistic/cartoon/3D/pixel/library) from **Library** uploads (oldest-first cycle).
- **AI Auto Campaigns**: template → list → trigger (added_date | service_date) + delay (≥15 min).
- **AI Chat**: conversations sidebar (rename/delete), image attachments (max N), run-state machine: queued → is_thinking → generating → **waiting_for_tool_approval → running_tool** → completed/failed/cancelled/interrupted — i.e. agent tool-calling with human approval.
- **Activity Feed**: every AI action logged (review: view | share: social post | blog: view | publish | hide | updateArticle).
- **Error taxonomy**: agentErrorCategory (rate_limit, insufficient_balance "Insufficient AI tokens", integration_error, token_expired…) + per-agent codes SEO01–99, SOC01–99, GEO01–99.

### 4.7 Dashboard (home)
- Greeting + performance tabs Google/Website/Blog; stat tabs: Review Statistics · Sentiment · Ranking & Competitors · Google Performance.
- Cards: Aggregated Reviews / Average Rating / Private Feedback with "+N in month"; per-site cards (Reviews, Rating, Recommended%, TrustScore); gamified **NEXT GOAL / Level Up** (N more 5-star reviews).
- AI Sentiment block + **Agent Activity** + quick actions (Quick Requests, Campaigns, **Kiosk Mode**).
- **"Your Results since joining"**: reviews, avg rating, maps rank, AI rank, impressions, clicks + 3 charts (Build Trust / Get Found / Win Customers), **Export CSV** (16 columns).

### 4.8 Settings
- **Team**: invite (name, email, role, language, locations); roles Owner vs Staff (location-scoped); invite links.
- **Limits**: 4 monthly cards — SMS, Email, WhatsApp, **AI Tokens** (sent/provided/remaining %, reset on 1st).
- **Billing**: Free/Paid plan tables **priced per location** (monthly/yearly, N-day trial); feature columns (SMS/email/WhatsApp/AI tokens, location limit, agents, employees, campaigns, website, widgets, disable branding…); Stripe portal (subscribe/cancel/switch/proration), coupons; **credits** ($1 = 100 credits; 1 SMS part = 1 credit US/CA, 5 UK/AU, 10 elsewhere; add funds $10 = 1,000).
- **Locations**: list/add/delete (plan-gated), channel matrix per location, connect/reconnect dialogs (Google OAuth vs "Google Public Access" read-only, FB, IG, LinkedIn, TikTok), URL-based imports (~20 sites), **2-way SMS number purchase** (monthly price, verification states), copy Location ID.
- **Integrations**: Review Sites / Social Media / Text Channels tabs; WhatsApp (Meta quality score), SMTP (host/port/user/pass), Twilio (SID/token/number).
- **Notifications**: 14+ toggle events (limit 80/100%, new lead, no reviews 7/14d, daily summary, auto share/reply, sentiment monthly, new review, article events, token expired) + browser push (per device, iOS ≥16.4, test button) + email (up to 5 addresses).
- **History**: Messages tab (filters: contact, channel, dates, category) + **AI tab** (tokens per action with feature labels and "What it does").
- **Account**: Access (name/email/password/language), Billing Info (address, legal, tax ID), **API Key** + Business ID → API docs.
- **Review Link settings** (5 tabs), **QR Code** (PNG, Kiosk, Canva template), **Location reconciliation** (limit reached → reduce or upgrade).
- **Automate**: Your Keys (API), API Docs, Zapier (AI Connector, 7,000+ apps), Google Sheets integration.

---

## 5. Backend API Surface (representative)

Base: `https://server.mylocalbusiness.io`

> **Replica status:** the replica implements its own Express API (`megaboa-replica/server/`, proxied at `/api`) whose shapes mirror the surfaces below. **Phase 1 (auth · businesses · reviews), Phase 2 (contacts · templates · campaigns · quick requests · review link), Phase 2B (employees · widget settings · opt-in settings), Phase 3 (rank analysis · AI ranking · GBP · website · social posts), Phase 4 (agents · chat), Phase 5 (settings) **and the Performance dashboard** are real HTTP**: `POST /api/auth/login|magic-link|verify|logout`, `GET /api/auth/session`, `GET/POST/PATCH /api/businesses`, `GET /api/reviews?businessId=`, `PUT /api/reviews/:id` (reply), `DELETE /api/reviews/:id/reply`, `POST /api/reviews/:id/toggle-visibility`, `POST /api/reviews/:id/ai-reply`, `GET/POST /api/contacts` + `DELETE /api/contacts/:id` + `POST /api/contacts/import` (CSV parsed server-side), `GET/POST /api/templates` + `DELETE /api/templates/:id`, `GET/POST /api/campaigns` + `DELETE /api/campaigns/:id`, `GET/POST /api/quick-requests`, `GET/PUT /api/review-link`, `GET/POST /api/employees` + `DELETE /api/employees/:id`, `GET/PUT /api/widgets`, `GET/PUT /api/optin` + `POST /api/optin/submit` (creates the Newsletter contact), `GET /api/rank-analysis` + `GET /api/ai-ranking` (deterministic, generated server-side from `src/lib/rankData.ts`), `GET/PUT /api/gbp`, `GET/PUT /api/website`, `GET/POST /api/social-posts` + `DELETE /api/social-posts/:id`, `GET/PUT /api/agent-settings`, `GET/POST /api/topics` + `DELETE /api/topics/:id` + `POST /api/topics/:id/move`, `GET/POST /api/articles` + `DELETE /api/articles/:id`, `GET /api/activities`, `GET/POST /api/library` + `DELETE /api/library/:id`, `GET /api/bulk-reply` + `POST /api/bulk-reply/{start,stop,tick,reset}`, `GET/POST /api/conversations` + `DELETE /api/conversations/:id`, `POST /api/chat/plan` (deterministic intent router with tool proposals), `GET /api/limits` + `POST /api/usage`, `GET /api/billing` + `POST /api/billing/{plan,funds,coupon}` + `DELETE /api/billing/coupon`, `GET /api/account` + `PATCH /api/account` + `PUT /api/account/billing-info` + `POST /api/account/regenerate-key`, `GET/POST /api/team` + `DELETE /api/team/:id`, `GET/PUT /api/notifications`, `GET /api/history` + `POST /api/history/{ai,message}` (AI/message logging + quota), `GET/PUT /api/integrations`, `GET/POST /api/locations-ex` + `DELETE /api/locations-ex?name=`, `GET /api/performance/competitors` + `GET /api/performance/google` + `GET /api/performance/sentiment` (deterministic competitor market + 30-day Google report + AI sentiment report generated server-side from `src/lib/performanceData.ts` / `src/lib/sentimentData.ts`) — bearer tokens, JSON-file persistence (`server/data/store.json`), user-scoped business lists, per-business review-link/opt-in/GBP/website/agent/settings defaults. **No mock families remain.**

```
Auth/business:  POST /business_users/{id}/login-business | business-signup | send_login_link | set-password/{id}
                POST /business_users/select-business | complete-business-signup
                GET  /business_users/businesses/{id}/logged | users | users/{id}
Google OAuth:   /business/{id}/connect-google[/select-account|select-locations|add-location|reset]
Onboarding:     /business/{id}/onboarding | product | products-choices | free-products-choices
Billing:        /business/{id}/billing-info | billing-portal | subscription/apply-coupon | api-key
                GET  /pricing-table/{id}
Per location:   /location/{biz}/{loc}/
  reviews, reviews/{id}[/reply|employees|widget-visibility], google-reviews/{...}/[ai-]reply,
  feedback/{id}/[reply|ai-reply], bulk-reply, review-sites, review-insights/{months},
  rank-analysis/{months,params} (maps), ai-rank-analysis/{months,params} (AI),
  metrics, listing/{info,attributes,categories,keywords,media,metrics,updates},
  campaign/{campaigns,contacts,lists,tags,templates,analytics,auto-invites-settings},
  send-review-invitations/{id}, review-invitation-history, employees[/leaderboard],
  posts, post/{id}/[generate-caption|cancel-schedule], articles, articles/{id}/[content|cover],
  website/{settings,domain,analytics}, library/images,
  ai-agents, ai-history, ai-activities, ai-chat/conversations[/{id}[/messages]],
  connect-{google,facebook,instagram,linkedin,tiktok,whatsapp}, smtp, twilio-sms, whatsapp,
  review-link[-info], optin-page, widgets/settings, social-sharing-template,
  share-review/queue, share-video-testimonial, notification-settings, push/*
Public:         /prospecting/public/widget/{id}[/leads|places], /location/site/{info,attributes,media,action-links}/{id}
Agency:         /agency/{get|theme|get-theme|get-theme-free}/{id}
```

---

## 6. Business Model (for replica planning)

- **Per-location subscription** (monthly/yearly) with free trial; free plan = credits-limited.
- Metered usage: **SMS/Email/WhatsApp sends** and **AI tokens** (reset monthly), overage via prepaid credits.
- White-label/agency layer: themes, "Powered by" toggles (PoweredBy, PoweredByClimbo, PoweredByUnbranded).
- Plan-gates virtually every feature (F01 "feature not in plan").

---

## 7. Replica Roadmap (suggested)

> **Status:** Phases 1–5 complete in `megaboa-replica/` (browser-verified), plus the final placeholder — the **Performance dashboard** (`/reputation/dashboard`: Review Statistics · Sentiment · Ranking & Competitors · Google Performance). **Backend migration complete:** Phase 1 (auth · businesses · reviews), Phase 2 (contacts · templates · campaigns · quick requests · review link), Phase 2B (employees · widget settings · opt-in settings), Phase 3 (rank analysis · AI ranking · Google Business Profile · website · social posts), Phase 4 (agents · bulk reply · chat), Phase 5 (limits · billing · account · team · notifications · history · integrations · location extras) **and the Performance dashboard (competitor scatter · Google performance report · AI sentiment report)** all run on the replica's Express + JSON-file API (real HTTP, bearer sessions); no mirrored mocks remain. The UI is fully translated (**English / Español**, i18next namespaces under `src/locales/`, language switcher in Settings → Account, persisted in localStorage); API error strings and demo seed content stay English.

**Phase 1 — Foundation (MVP auth + core)** ✅
1. React + Vite + hash (or browser) router, TanStack Query, Zustand, i18next, design tokens above.
2. Backend (REST): auth (email/password + magic link), business + location models, Google Business Profile OAuth (Business Information API), review ingestion (Google first, then FB + manual/API imports).
3. Screens: onboarding (3 steps), choose business, home dashboard, review feed with filters + reply.

**Phase 2 — Growth engine** ✅
4. Review Link funnel + QR + kiosk; employee links + attribution + leaderboard.
5. Contacts/Tags/CSV import, templates (SMS/Email), quick requests + campaigns + drip + reminders (Twilio + SMTP), opt-in page, auto-send.
6. Widgets (4 types + embed), share-to-social.

**Phase 3 — Visibility & Content** ✅
7. Maps rank grid (keyword+radius, monthly snapshots), competitor scatter, GBP editor (info/photos/hours/services/booking), GBP posts.
8. Website builder (sections/themes/publish/custom domain/SEO), blog articles.
9. Social publishing wizard (FB/IG) + post templates.

**Phase 4 — AI layer** ✅
10. Sentiment analysis, AI review replies, then the 4 agents (SEO/Social/GEO/Auto-Campaigns) with activity feed + error taxonomy, AI chat with tool approval.
11. AI ranking (ChatGPT/Gemini/Perplexity/Grok probes).

**Phase 5 — Monetization & scale** ✅
12. Stripe plans (per location), credits, limits/usage meters, team roles, notifications (push+email), history, API keys + Zapier, multi-language. *(Replica: mock backend — real plan catalog captured from the app bundle, Stripe portal/canva/zapier represented as dialogs/toasts.)*

**Key external dependencies to plan:** Google Business Profile OAuth + Business Information/Performance APIs, Meta (FB/IG) Graph APIs, Twilio/WhatsApp, SMTP, Stripe, LLM provider (tokens metering), map provider for rank grid, rank-checker data source (manual geogrid API or custom SERP fetch), AI-visibility probe provider.

---

## 8. Extracted Assets (kept on disk)

- `C:\Users\Taher Khan\AppData\Local\Temp\opencode\megaboa\main.js` — production bundle (5.5 MB)
- `...\megaboa\ns\*.json|obj.txt` — 40 UI-string namespaces (reputation, listing, campaigns, aiAgent, settings, home, website, demo…)
- `...\megaboa\extract.ps1` — re-runnable extractor

The `demo.json` (714 KB) contains full mock businesses (Sunny Cafe, Tech Solutions, Wellness Spa) with reviews, campaigns, articles, sentiment outputs — excellent fixtures for building the replica UI.
