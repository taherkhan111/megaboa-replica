import type { AuthEvent, Business, Review, ReviewSource } from "../types";
import { apiFetch } from "./http";
import { activeBusiness } from "./scope";
import { logAiUsage } from "./settingsApi";

/**
 * Phase 1 API client (auth · businesses · reviews) — real HTTP calls
 * against the Express backend (server/index.ts, proxied under /api).
 * The Google connect constants stay client-side (simulated OAuth).
 */

/* ---------------- auth ---------------- */

let pendingMagicToken: string | null = null;

export async function apiLogin(email: string, password: string): Promise<{ token: string; email: string }> {
  return apiFetch("/auth/login", { method: "POST", body: { email, password } });
}

export async function apiSendMagicLink(email: string): Promise<void> {
  const { token } = await apiFetch<{ token: string }>("/auth/magic-link", {
    method: "POST",
    body: { email },
  });
  pendingMagicToken = token;
}

export async function apiVerifyMagicLink(email: string): Promise<{ token: string; email: string }> {
  return apiFetch("/auth/verify", { method: "POST", body: { email, token: pendingMagicToken } });
}

export async function apiValidateSession(): Promise<{ email: string }> {
  return apiFetch("/auth/session");
}

export async function apiLogout(): Promise<void> {
  await apiFetch("/auth/logout", { method: "POST" });
}

/** Revoke every session for this account (Settings → History → Account activity). */
export async function apiLogoutAll(): Promise<{ ok: boolean; revoked: number }> {
  return apiFetch("/auth/logout-all", { method: "POST" });
}

/** The signed-in account's auth trail (login, magic links, sign-outs). */
export async function apiGetAuthEvents(): Promise<AuthEvent[]> {
  return apiFetch("/auth/events");
}

/* ---------------- businesses ---------------- */

export async function apiGetBusinesses(): Promise<Business[]> {
  return apiFetch("/businesses");
}

export async function apiCreateBusiness(input: {
  name: string;
  category?: string;
  googleAccount: string;
  locations: string[];
}): Promise<Business> {
  return apiFetch("/businesses", { method: "POST", body: input });
}

export async function apiPatchBusiness(id: string, patch: Partial<Business>): Promise<Business> {
  return apiFetch(`/businesses/${id}`, { method: "PATCH", body: patch });
}

/* ---------------- reviews ---------------- */

const activeBusinessId = (): string => activeBusiness()?.id ?? "";

const byNewest = (a: Review, b: Review) => +new Date(b.date) - +new Date(a.date);

export async function apiGetReviews(): Promise<Review[]> {
  const businessId = activeBusinessId();
  if (!businessId) return [];
  const list = await apiFetch<Review[]>(`/reviews?businessId=${encodeURIComponent(businessId)}`);
  return [...list].sort(byNewest);
}

export async function apiReplyToReview(id: string, reply: string): Promise<Review[]> {
  const list = await apiFetch<Review[]>(`/reviews/${id}`, { method: "PUT", body: { reply } });
  return [...list].sort(byNewest);
}

export async function apiDeleteReply(id: string): Promise<Review[]> {
  const list = await apiFetch<Review[]>(`/reviews/${id}/reply`, { method: "DELETE" });
  return [...list].sort(byNewest);
}

export async function apiToggleWidgetVisibility(id: string): Promise<Review[]> {
  const list = await apiFetch<Review[]>(`/reviews/${id}/toggle-visibility`, { method: "POST" });
  return [...list].sort(byNewest);
}

/** Add one review manually (Reviews page → "Add review"). */
export async function apiCreateReview(input: {
  reviewerName: string;
  source: ReviewSource;
  rating: number;
  maxRating?: 5 | 10;
  text: string;
  date?: string;
}): Promise<Review[]> {
  const businessId = activeBusinessId();
  const list = await apiFetch<Review[]>("/reviews", { method: "POST", body: { businessId, review: input } });
  return [...list].sort(byNewest);
}

/** Import reviews from a CSV string (Reviews page → "Import CSV"). */
export async function apiImportReviews(csv: string): Promise<{ list: Review[]; imported: number; skipped: number }> {
  const businessId = activeBusinessId();
  const res = await apiFetch<{ list: Review[]; imported: number; skipped: number }>("/reviews/import", {
    method: "POST",
    body: { businessId, csv },
  });
  return { ...res, list: [...res.list].sort(byNewest) };
}

/** Edit a review's content (Reviews page → "Edit"). */
export async function apiUpdateReview(id: string, patch: Partial<Review>): Promise<Review[]> {
  const list = await apiFetch<Review[]>(`/reviews/${id}`, { method: "PATCH", body: patch });
  return [...list].sort(byNewest);
}

/** Delete a review entirely (Reviews page → "Delete"). */
export async function apiDeleteReview(id: string): Promise<Review[]> {
  const list = await apiFetch<Review[]>(`/reviews/${id}`, { method: "DELETE" });
  return [...list].sort(byNewest);
}

export async function apiGenerateAiReply(review: Review): Promise<string> {
  const { reply } = await apiFetch<{ reply: string }>(`/reviews/${review.id}/ai-reply`, {
    method: "POST",
  });
  // Consume the monthly AI token quota and log the action in Settings →
  // History (server-owned since Phase 5).
  await logAiUsage("review_reply", 400 + (Math.abs(hashCode(review.id)) % 500));
  return reply;
}

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return h;
}

/* ---------------- google connect (onboarding) ---------------- */
// The simulated Google connect uses the signed-in account and locations
// the user types themselves — no mock Sunny Café accounts anywhere.
