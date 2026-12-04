import type { Review, SentimentReport } from "../types";

/**
 * Sentiment analysis — pure module shared by the Express API
 * (server/routes/performance.ts) and its tests.
 *
 * The demo business keeps its captured Sunny Café report (same fidelity
 * approach as the Performance numbers); every other business gets a
 * deterministic report derived from its own reviews: keyword buckets over
 * the positive/critical reviews become strengths and friction points, the
 * average rating sets the tone, and unanswered reviews shape the action
 * plan. Same input → same report, no randomness, no clock reads.
 */

/** Captured Sunny Café sentiment report (real-app data, demo business only). */
export const DEMO_SENTIMENT: SentimentReport = {
  summary:
    "Overall sentiment is very positive. Customers consistently praise the coffee quality, friendly staff and cozy atmosphere. Recurring friction points are weekend wait times and noise level during peak hours.",
  whatsGoingWell: [
    "Coffee and food quality mentioned in 82% of positive reviews",
    "Staff friendliness highlighted 24 times this month",
    "Pet-friendly patio is a differentiator competitors lack",
  ],
  areasToImprove: [
    "Weekend wait times mentioned in 6 negative reviews",
    "Noise level during morning rush",
    "Limited vegan pastry options",
  ],
  actionPlan: [
    { horizon: "Short term", task: "Add a second barista on Saturday mornings", priority: "High" },
    { horizon: "Short term", task: "Reply to all unanswered reviews from the last 7 days", priority: "High" },
    { horizon: "Medium term", task: "Introduce a queue-number system for peak hours", priority: "Medium" },
    { horizon: "Long term", task: "Add acoustic panels to reduce patio noise", priority: "Low" },
  ],
  updatedAt: "2026-11-01",
};

interface Bucket {
  /** human label used in report sentences */
  label: string;
  words: string[];
}

/** Themes scanned in positive reviews (≥ 4★). */
const STRENGTHS: Bucket[] = [
  { label: "staff friendliness", words: ["friendly", "staff", "welcoming", "polite", "kind", "helpful", "attentive", "remember", "hospitality"] },
  { label: "product quality", words: ["delicious", "quality", "fresh", "tasty", "perfect", "amazing", "best", "love", "great", "coffee", "food", "pastry", "croissant", "espresso"] },
  { label: "atmosphere & space", words: ["cozy", "atmosphere", "interior", "beautiful", "ambiance", "patio", "clean", "comfortable", "pet friendly", "decor"] },
  { label: "value for money", words: ["value", "worth", "affordable", "loyalty", "reasonable"] },
  { label: "fast service", words: ["quick", "fast", "prompt", "efficient", "on time", "immediately"] },
];

/** Themes scanned in critical reviews (≤ 3★). */
const FRICTION: Bucket[] = [
  { label: "wait times", words: ["wait", "waiting", "slow", "queue", "line", "minutes", "took", "delay", "forever"] },
  { label: "noise levels", words: ["noisy", "noise", "loud", "music"] },
  { label: "staff interactions", words: ["rude", "ignored", "unfriendly", "overwhelmed", "apologize", "nobody", "inattentive"] },
  { label: "order issues", words: ["cold", "stale", "wrong", "missing", "disappointed", "disappointing", "bad"] },
  { label: "pricing", words: ["expensive", "overpriced", "pricey"] },
  { label: "limited options", words: ["limited", "options", "variety", "vegan", "selection"] },
];

const norm = (r: Review) => (r.maxRating === 10 ? r.rating / 2 : r.rating);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function countMatches(reviews: Review[], bucket: Bucket): number {
  return reviews.filter((r) => {
    const text = r.text.toLowerCase();
    return bucket.words.some((w) => text.includes(w));
  }).length;
}

/** Deterministic sentiment report for a business's own reviews. */
export function buildSentimentReport(reviews: Review[]): SentimentReport {
  if (reviews.length === 0) {
    return {
      summary: "No reviews yet — once customers start reviewing, their feedback will be analysed here.",
      whatsGoingWell: [],
      areasToImprove: [],
      actionPlan: [
        {
          horizon: "Short term",
          task: "Set up your Review Link and invite your first customers to review",
          priority: "High",
        },
      ],
      updatedAt: "",
    };
  }

  const positives = reviews.filter((r) => norm(r) >= 4);
  const criticals = reviews.filter((r) => norm(r) <= 3);

  const top = (buckets: Bucket[], pool: Review[], limit: number) =>
    buckets
      .map((b, i) => ({ b, i, n: countMatches(pool, b) }))
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n || a.i - b.i)
      .slice(0, limit);

  const strengths = top(STRENGTHS, positives, 3);
  const frictions = top(FRICTION, criticals, 3);

  const avg = reviews.reduce((s, r) => s + norm(r), 0) / reviews.length;
  const tone =
    avg >= 4.5 ? "very positive" : avg >= 4 ? "positive" : avg >= 3.2 ? "mixed" : "under pressure";

  const summary =
    `Overall sentiment is ${tone}: customers rate you ${avg.toFixed(1)}/5 across ` +
    `${reviews.length} review${reviews.length === 1 ? "" : "s"}. ` +
    (strengths.length > 0
      ? `Recurring praise centers on ${strengths.map((s) => s.b.label).join(", ")}.`
      : "Reviewers highlight few consistent themes so far.") +
    (frictions.length > 0
      ? ` Friction points to watch: ${frictions.map((f) => f.b.label).join(", ")}.`
      : " No recurring complaints detected.");

  const whatsGoingWell =
    strengths.length > 0
      ? strengths.map((s) => `${cap(s.b.label)} mentioned in ${s.n} positive review${s.n === 1 ? "" : "s"}`)
      : [`Customers average ${avg.toFixed(1)}/5 across ${reviews.length} reviews`];

  const areasToImprove =
    frictions.length > 0
      ? frictions.map((f) => `${cap(f.b.label)} raised in ${f.n} critical review${f.n === 1 ? "" : "s"}`)
      : criticals.length > 0
        ? [`${criticals.length} review${criticals.length === 1 ? "" : "s"} rated 3★ or lower`]
        : ["No recurring complaints — keep responding promptly to maintain this"];

  const unreplied = reviews.filter((r) => !r.replied).length;
  const actionPlan: SentimentReport["actionPlan"] = [];
  if (unreplied > 0) {
    actionPlan.push({
      horizon: "Short term",
      task: `Reply to the ${unreplied} unanswered review${unreplied === 1 ? "" : "s"}`,
      priority: "High",
    });
  }
  if (frictions.length > 0) {
    actionPlan.push({
      horizon: "Short term",
      task: `Address the recurring ${frictions[0].b.label} mentioned in reviews`,
      priority: "High",
    });
  }
  if (avg < 4.5) {
    actionPlan.push({
      horizon: "Medium term",
      task: "Ask happy customers to share their experience publicly",
      priority: "Medium",
    });
  }
  if (frictions.length > 1) {
    actionPlan.push({
      horizon: "Long term",
      task: `Plan fixes for ${frictions.slice(1).map((f) => f.b.label).join(" and ")}`,
      priority: "Low",
    });
  }
  if (actionPlan.length === 0) {
    actionPlan.push({
      horizon: "Long term",
      task: "Keep engaging with reviewers to grow your visibility",
      priority: "Low",
    });
  }

  const updatedAt = reviews.reduce((m, r) => (r.date > m ? r.date : m), "").slice(0, 10);

  return { summary, whatsGoingWell, areasToImprove, actionPlan: actionPlan.slice(0, 4), updatedAt };
}
