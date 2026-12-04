import { hash, rand } from "./rankData";

/**
 * Pure, deterministic Performance-dashboard generators shared by the client
 * (src/lib/performanceApi.ts → HTTP client) and the Express API
 * (server/routes/performance.ts). No localStorage, no auth, no browser
 * globals — safe to import from either side.
 *
 * Same business always yields the same competitor market and Google
 * performance report, like a cached monthly report from the real API.
 */

/* ---------------- Search Console-style query list ---------------- */

export interface ConsoleQuery {
  q: string;
  clicks: number;
  impr: number;
  pos: number;
}

/**
 * The Search Console query set — pure core of `searchConsoleStats`
 * (visibilityApi, website editor) and the keywords of the Google
 * Performance report. Demo keeps its captured café queries; every other
 * business gets queries derived from its own name/category.
 */
export function searchConsoleQueries(demo: boolean, rawName: string, rawCat: string): ConsoleQuery[] {
  const name = rawName.toLowerCase();
  const cat = rawCat.toLowerCase();
  return demo
    ? [
        { q: "sunny cafe brooklyn", clicks: 42, impr: 510, pos: 1.4 },
        { q: "coffee shop atlantic ave", clicks: 28, impr: 430, pos: 2.1 },
        { q: "best latte near brooklyn heights", clicks: 17, impr: 390, pos: 3.6 },
        { q: "cafe with wifi brooklyn", clicks: 11, impr: 240, pos: 5.2 },
        { q: "pastries downtown brooklyn", clicks: 8, impr: 180, pos: 6.8 },
      ]
    : [
        { q: name, clicks: 42, impr: 510, pos: 1.4 },
        { q: `${cat} near me`, clicks: 28, impr: 430, pos: 2.1 },
        { q: `best ${name}`, clicks: 17, impr: 390, pos: 3.6 },
        { q: `${name} open now`, clicks: 11, impr: 240, pos: 5.2 },
        { q: `${name} reviews`, clicks: 8, impr: 180, pos: 6.8 },
      ];
}

/* ---------------- competitor scatter + review score ranking ---------------- */

export interface CompetitorPoint {
  name: string;
  /** number of Google reviews */
  reviews: number;
  /** average rating, 0–5 */
  rating: number;
}

/** The subset of a business the generators need. */
export interface PerformanceBusiness {
  id: string;
  name: string;
  category: string;
  locations: string[];
  /** true for the first (demo) business — the only one with captured seeds */
  demo: boolean;
}

/** Demo gets a fixed Brooklyn café market; new businesses get a market
 *  derived from their own category and city (never shared across businesses). */
const DEMO_COMPETITORS: CompetitorPoint[] = [
  { name: "Brooklyn Bean & Brew", reviews: 214, rating: 4.6 },
  { name: "Atlantic Ave Coffee", reviews: 168, rating: 4.4 },
  { name: "Heights Roast House", reviews: 96, rating: 4.8 },
  { name: "Dumbo Grind Co.", reviews: 61, rating: 4.1 },
  { name: "Cobble Hill Café", reviews: 44, rating: 4.7 },
  { name: "Park Slope Espresso", reviews: 27, rating: 3.9 },
  { name: "Fulton Street Coffee", reviews: 15, rating: 4.2 },
];

function titleCase(s: string): string {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function buildCompetitors(biz: PerformanceBusiness): CompetitorPoint[] {
  if (biz.demo) return DEMO_COMPETITORS;
  const cat = titleCase((biz.category || "local business").toLowerCase());
  const city = biz.locations[0]?.split(" — ").pop() ?? "Downtown";
  const r = rand(hash(`competitors|${biz.id}`));
  const stems = [
    `${city} ${cat} Co.`,
    `Premier ${cat}`,
    `${cat} House`,
    `${city} ${cat} Club`,
    `The ${cat} Room`,
    `Star ${cat}`,
    `City ${cat} Hub`,
  ];
  return stems.map((name) => ({
    name,
    reviews: 8 + Math.floor(r() * 200),
    rating: Math.round((3.5 + r() * 1.4) * 10) / 10,
  }));
}

/** Review Score (0–10): weighted blend of average rating and review volume. */
export function reviewScore(reviews: number, rating: number): number {
  if (reviews === 0) return 0;
  const score = (rating / 5) * 6 + (Math.min(reviews, 150) / 150) * 4;
  return Math.round(Math.min(10, score) * 10) / 10;
}

/* ---------------- Google Performance (last 30 days) ---------------- */

export interface GpKeyword {
  q: string;
  views: number;
  pos: number;
}

export interface GooglePerformance {
  searchViews: number;
  mapsViews: number;
  websiteClicks: number;
  callClicks: number;
  directionRequests: number;
  conversations: number;
  /** percent change vs the previous 30 days, per metric */
  delta: {
    search: number;
    maps: number;
    website: number;
    calls: number;
    directions: number;
    conversations: number;
  };
  daily: { date: string; search: number; maps: number }[];
  keywords: GpKeyword[];
}

export function buildGooglePerformance(biz: PerformanceBusiness): GooglePerformance {
  const demo = biz.demo;
  const r = rand(hash(`gperf|${biz.id}`));

  // Demo numbers mirror the captured "Google Performance Analysis" report
  // (Search 1,620 · Maps 1,220 · web 186 · calls 74 · directions 132 · conv 21).
  const base = demo
    ? { search: 1620, maps: 1220, website: 186, calls: 74, directions: 132, conversations: 21 }
    : (() => {
        const search = 140 + Math.floor(r() * 320);
        return {
          search,
          maps: Math.round(search * (0.55 + r() * 0.3)),
          website: Math.round(search * 0.12),
          calls: Math.round(search * 0.05),
          directions: Math.round(search * 0.08),
          conversations: Math.max(1, Math.round(search * 0.015)),
        };
      })();

  const delta = demo
    ? { search: 18, maps: 12, website: 9, calls: -4, directions: 15, conversations: 6 }
    : {
        search: Math.round(r() * 40 - 12),
        maps: Math.round(r() * 40 - 12),
        website: Math.round(r() * 40 - 12),
        calls: Math.round(r() * 40 - 12),
        directions: Math.round(r() * 40 - 12),
        conversations: Math.round(r() * 40 - 12),
      };

  // Split each total across the last 30 days with plausible daily noise.
  const weights = Array.from({ length: 30 }, () => 0.55 + r() * 0.9);
  const wSum = weights.reduce((a, b) => a + b, 0);
  const today = new Date();
  const daily = weights.map((w, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (29 - i));
    return {
      date: `${d.getMonth() + 1}/${d.getDate()}`,
      search: Math.round((base.search * w) / wSum),
      maps: Math.round((base.maps * w) / wSum),
    };
  });

  // Top search keywords reuse the Search Console query set (demo keeps its
  // café queries; new businesses get queries from their own name/category).
  const keywords: GpKeyword[] = searchConsoleQueries(demo, biz.name, biz.category || "local business").map((q) => ({
    q: q.q,
    views: q.impr,
    pos: q.pos,
  }));

  return {
    searchViews: base.search,
    mapsViews: base.maps,
    websiteClicks: base.website,
    callClicks: base.calls,
    directionRequests: base.directions,
    conversations: base.conversations,
    delta,
    daily,
    keywords,
  };
}
