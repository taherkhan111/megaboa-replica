import type {
  AiProviderResult,
  GbpProfile,
  RankSnapshot,
  SocialPost,
  WebsiteSettings,
} from "../types";
import { apiFetch } from "./http";
import { useAuth } from "../store/auth";
import { activeBusiness, businessName, isDemoBusiness } from "./scope";
import { hash, rand } from "./rankData";
import { searchConsoleQueries } from "./performanceData";

/**
 * Phase 3 API client — the async families now live on the Express backend
 * (server/routes/*): rank analysis, AI ranking, GBP profile, website
 * settings and social posts. Exported names and signatures are unchanged,
 * so no page edits were needed. Pure UI helpers stay here: theme/keyword/
 * provider constants, month + keyword selectors and the deterministic
 * Search Console demo numbers (sync — used by the website editor and the
 * later Performance dashboard).
 */

// Re-exported for the pages (SocialPage imports these types from here).
export type {
  AiCandidate,
  AiProviderResult,
  SocialPlatform,
  SocialPost,
  SocialPostType,
  SocialStatus,
} from "../types";
// Provider metadata (logos/colors) lives in the shared ranking module.
export { AI_PROVIDERS } from "./rankData";

/** Active business id — route guards guarantee one is selected. */
function bizId(): string {
  const id = useAuth.getState().activeBusinessId;
  if (!id) throw new Error("No business selected.");
  return id;
}

const withBiz = () => `businessId=${encodeURIComponent(bizId())}`;

/* ---------------- maps rank grid ---------------- */

export const RADII = [1, 2, 5, 10, 25];

export function availableMonths(): string[] {
  const out: string[] = [];
  const d = new Date();
  for (let i = 0; i < 6; i++) {
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1 - i).padStart(2, "0")}`);
  }
  return out;
}

const KEYWORDS = ["coffee shop", "cafe near me", "best latte brooklyn"];

export function availableKeywords(): string[] {
  // Demo business keeps the coffee keywords; new businesses get keywords
  // derived from their own name/category/location.
  if (!isDemoBusiness()) {
    const biz = activeBusiness();
    const cat = (biz?.category || "local business").toLowerCase();
    const city = biz?.locations[0]?.split(" — ").pop() ?? "";
    const name = (biz?.name ?? "my business").toLowerCase();
    return [cat, `${cat} near me`, `${name} ${city}`.trim()];
  }
  return KEYWORDS;
}

export async function apiGetRankSnapshot(keyword: string, radius: number, month: string): Promise<RankSnapshot> {
  return apiFetch(`/rank-analysis?${withBiz()}&keyword=${encodeURIComponent(keyword)}&radius=${radius}&month=${encodeURIComponent(month)}`);
}

/* ---------------- Google Business Profile ---------------- */

export async function apiGetGbpProfile(): Promise<GbpProfile> {
  return apiFetch(`/gbp?${withBiz()}`);
}

export async function apiSaveGbpProfile(profile: GbpProfile): Promise<GbpProfile> {
  return apiFetch("/gbp", { method: "PUT", body: { businessId: bizId(), profile } });
}

/* ---------------- website builder ---------------- */

export const THEMES = [
  { id: "stone", name: "Stone", bg: "#f5f5f4", accent: "#57534e" },
  { id: "ink", name: "Ink", bg: "#f8fafc", accent: "#0f172a" },
  { id: "mint", name: "Mint", bg: "#f0fdf9", accent: "#0d9488" },
  { id: "azure", name: "Azure", bg: "#eff6ff", accent: "#2563eb" },
  { id: "olive", name: "Olive", bg: "#f7fee7", accent: "#4d7c0f" },
  { id: "blush", name: "Blush", bg: "#fff1f2", accent: "#be123c" },
  { id: "sand", name: "Sand", bg: "#fffbeb", accent: "#b45309" },
  { id: "grape", name: "Grape", bg: "#faf5ff", accent: "#7e22ce" },
  { id: "slate", name: "Slate", bg: "#f1f5f9", accent: "#334155" },
  { id: "rose", name: "Rose", bg: "#fff7ed", accent: "#c2410c" },
];

export async function apiGetWebsite(): Promise<WebsiteSettings> {
  return apiFetch(`/website?${withBiz()}`);
}

export async function apiSaveWebsite(s: WebsiteSettings): Promise<WebsiteSettings> {
  return apiFetch("/website", { method: "PUT", body: { businessId: bizId(), settings: s } });
}

/* ---------------- AI ranking (ChatGPT / Gemini / Perplexity / Grok) ---------------- */

export async function apiGetAiRanking(keyword: string, radius: number): Promise<AiProviderResult[]> {
  return apiFetch(`/ai-ranking?${withBiz()}&keyword=${encodeURIComponent(keyword)}&radius=${radius}`);
}

/* ---------------- social publishing ---------------- */

export const PLATFORM_SPECS = {
  Facebook: { ratio: "1:1 or 4:5", max: "10 MB", note: "Images up to 1080px wide" },
  Instagram: { ratio: "1:1 (feed) · 9:16 (story/reel)", max: "100 MB", note: "Video max 60s for Reels" },
  Google: { ratio: "16:9 or 1:1", max: "5 MB", note: "Posts expire after 7 days" },
} as const;

export async function apiGetSocialPosts(): Promise<SocialPost[]> {
  return apiFetch(`/social-posts?${withBiz()}`);
}

export async function apiSaveSocialPost(post: SocialPost): Promise<SocialPost[]> {
  return apiFetch("/social-posts", { method: "POST", body: { businessId: bizId(), post } });
}

export async function apiDeleteSocialPost(id: string): Promise<SocialPost[]> {
  return apiFetch(`/social-posts/${id}?${withBiz()}`, { method: "DELETE" });
}

/** Search Console-style demo numbers, deterministic per property. */
export function searchConsoleStats(subdomain: string) {
  const r = rand(hash(`sc|${subdomain}`));
  const days = 30;
  const clicks: number[] = [];
  const impressions: number[] = [];
  for (let i = 0; i < days; i++) {
    clicks.push(Math.round(4 + r() * 18));
    impressions.push(Math.round(60 + r() * 260));
  }
  // Demo business keeps its original café queries; new businesses get
  // queries derived from their own name/category (shared pure helper).
  const demo = isDemoBusiness();
  return {
    clicks,
    impressions,
    totalClicks: clicks.reduce((a, b) => a + b, 0),
    totalImpressions: impressions.reduce((a, b) => a + b, 0),
    avgPosition: Math.round((2.5 + r() * 4) * 10) / 10,
    queries: searchConsoleQueries(demo, businessName(), activeBusiness()?.category ?? "local business"),
    pages: demo
      ? [
          { p: "/", clicks: 74, impr: 980, pos: 2.2 },
          { p: "/menu", clicks: 21, impr: 300, pos: 4.1 },
          { p: "/catering", clicks: 10, impr: 150, pos: 6.3 },
        ]
      : [
          { p: "/", clicks: 74, impr: 980, pos: 2.2 },
          { p: "/about", clicks: 21, impr: 300, pos: 4.1 },
          { p: "/contact", clicks: 10, impr: 150, pos: 6.3 },
        ],
  };
}
