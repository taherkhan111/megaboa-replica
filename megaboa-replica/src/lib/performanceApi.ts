import type { SentimentReport } from "../types";
import type { CompetitorPoint, GooglePerformance, GpKeyword } from "./performanceData";
import { apiFetch } from "./http";
import { useAuth } from "../store/auth";

/**
 * Performance dashboard API client — competitor scatter + Review Score
 * ranking, the last-30-days Google Performance report and the AI sentiment
 * report live on the Express backend (server/routes/performance.ts).
 * Exported names and signatures are unchanged, so no page edits were
 * needed beyond pointing sentiment at the API.
 *
 * The generators themselves are pure and shared with the server via
 * performanceData.ts / sentimentData.ts (`reviewScore` is re-exported
 * here for the page).
 */

export type { CompetitorPoint, GooglePerformance, GpKeyword };
export { reviewScore } from "./performanceData";

/** Active business id — route guards guarantee one is selected. */
function bizId(): string {
  const id = useAuth.getState().activeBusinessId;
  if (!id) throw new Error("No business selected.");
  return id;
}

const withBiz = () => `businessId=${encodeURIComponent(bizId())}`;

export async function apiGetCompetitors(): Promise<CompetitorPoint[]> {
  return apiFetch(`/performance/competitors?${withBiz()}`);
}

export async function apiGetGooglePerformance(): Promise<GooglePerformance> {
  return apiFetch(`/performance/google?${withBiz()}`);
}

/** AI sentiment report — captured for the demo business, derived from the
 * business's own reviews everywhere else (server/routes/performance.ts). */
export async function apiGetSentiment(): Promise<SentimentReport> {
  return apiFetch(`/performance/sentiment?${withBiz()}`);
}
