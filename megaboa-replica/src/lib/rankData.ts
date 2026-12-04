import type { AiProviderResult, RankPoint, RankSnapshot } from "../types";

/**
 * Pure, deterministic ranking generators shared by the client (UI selectors)
 * and the Express API (server/routes/rank.ts). No localStorage, no auth, no
 * browser globals — safe to import from either side.
 *
 * Same inputs always yield the same grid/results, like a cached monthly
 * snapshot from the real rank-analysis endpoint.
 */

/** Deterministic hash so the same keyword+radius+month always yields the same grid. */
export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rand(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const GRID = 7; // 7x7 geogrid

/**
 * Builds a plausible geogrid: your business sits near the center (strong rank),
 * and position degrades with distance from center plus noise — like real local results.
 */
export function buildRankSnapshot(keyword: string, radius: number, month: string): RankSnapshot {
  const r = rand(hash(`${keyword}|${radius}|${month}`));
  const center = (GRID - 1) / 2;
  // business pin offset from grid center (your actual address)
  const bx = center + (r() - 0.5) * 1.4;
  const by = center + (r() - 0.5) * 1.4;

  const points: RankPoint[] = [];
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      const dist = Math.hypot(x - bx, y - by);
      // base rank grows with distance; noise ±3
      let pos = Math.round(1 + dist * 3.4 + (r() - 0.5) * 6);
      pos = Math.max(1, Math.min(28, pos));
      // near the business, clamp to top positions
      if (dist < 0.9) pos = Math.max(1, pos - 6);
      points.push({ x, y, pos });
    }
  }

  // pin the business itself: nearest point becomes "you" (pos 1 marker)
  const bi = Math.round(by) * GRID + Math.round(bx);
  if (points[bi]) points[bi] = { ...points[bi], pos: 0 };

  const ranked = points.filter((p) => p.pos > 0);
  const avg = ranked.reduce((s, p) => s + p.pos, 0) / ranked.length;

  return { month, keyword, radius, points, avgPosition: Math.round(avg * 10) / 10 };
}

/* ---------------- AI ranking (ChatGPT / Gemini / Perplexity / Grok) ---------------- */

export const AI_PROVIDERS = [
  { id: "chatgpt", name: "ChatGPT", color: "#10a37f", logo: "🤖" },
  { id: "gemini", name: "Gemini", color: "#4285f4", logo: "✨" },
  { id: "perplexity", name: "Perplexity", color: "#20808d", logo: "🔍" },
  { id: "grok", name: "Grok", color: "#1d1d1f", logo: "𝕏" },
] as const;

const COMPETITORS = [
  { name: "Harbor Roasters", mention: "specialty coffee, DUMBO" },
  { name: "Court Street Coffee", mention: "quick espresso, Cobble Hill" },
  { name: "Leaf & Bean", mention: "cozy café, Brooklyn Heights" },
  { name: "Ninth Street Espresso", mention: "classic NY café" },
  { name: "Devoción", mention: "fresh-roasted Colombian beans" },
];

/**
 * Deterministic per keyword+radius+provider — same inputs always give the
 * same candidate list, like a cached monthly snapshot. The business's own
 * name/category are passed in so the server can build it from its records.
 */
export function buildAiRanking(
  bizName: string,
  bizCategory: string,
  keyword: string,
  radius: number,
): AiProviderResult[] {
  return AI_PROVIDERS.map((p) => {
    const r = rand(hash(`ai|${p.id}|${keyword}|${radius}`));
    const n = 3 + Math.floor(r() * 3); // 3-5 candidates
    const shuffled = [...COMPETITORS].sort(() => r() - 0.5).slice(0, n);

    // your business position: sometimes off the list entirely
    const roll = r();
    const youIndex = roll < 0.18 ? -1 : Math.floor(r() * (n + 1));

    const candidates = shuffled.map((c) => ({
      name: c.name,
      mention: c.mention,
      reason: `Mentioned frequently for “${keyword}” with strong review signals and consistent NAP data across directories.`,
      isYou: false,
    }));

    if (youIndex >= 0) {
      candidates.splice(youIndex, 0, {
        name: bizName,
        mention: `${(bizCategory || "local business").toLowerCase()}, ${radius}km radius`,
        reason:
          roll < 0.5
            ? `Your listing matches “${keyword}” closely — strong review velocity and a complete profile push you near the top.`
            : `You appear for “${keyword}” but competitors have more reviews and fresher content, so you sit mid-list.`,
        isYou: true,
      });
    }

    const yourRank = youIndex >= 0 ? youIndex + 1 : null;

    return {
      providerId: p.id,
      providerName: p.name,
      yourRank,
      candidates,
      yourReason:
        yourRank !== null
          ? candidates[youIndex]?.reason ?? ""
          : "",
      offListReason:
        `This provider didn't return your business for “${keyword}” at ${radius}km. Typical causes: fewer recent reviews than the listed candidates, an incomplete attribute set, or the model favoring chains with more training data. Boost reviews and keep your profile complete, then check next month's snapshot.`,
    };
  });
}
