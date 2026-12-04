import { useAuth } from "../store/auth";
import type { Business } from "../types";

/**
 * Per-business data scoping.
 *
 * Every localStorage key that holds business data is suffixed with the active
 * business id (`mb.reviews#biz_123`), so each business keeps an isolated
 * dataset. Legacy unsuffixed keys (written before multi-business support)
 * are migrated once to the first business — the demo "Sunny Café" account.
 *
 * Only that first business receives demo seeds; every business added later
 * starts completely empty with neutral defaults derived from its name.
 */

// Phase 2 keys (contacts · templates · campaigns · quickRequests · reviewLink),
// Phase 2B keys (employees · widget · optin · optinSubmissions), Phase 3 keys
// (gbp · website · socialPosts), Phase 4 keys (agentSettings · agentTopics ·
// agentArticles · agentActivities · agentLibrary · bulkReply · chatConversations)
// and Phase 5 keys (limits · billing · team · account · notifications · history
// · integrations · locationsEx) are server-owned now and no longer live in
// localStorage.
const SCOPED_KEYS = [
  "mb.reviews",
];

let migrated = false;

/** One-time move of pre-multi-business keys onto the first business. */
function ensureMigrated() {
  if (migrated) return;
  const first = useAuth.getState().businesses[0];
  if (!first) return; // not hydrated / no business yet — retry on next call
  migrated = true;
  for (const key of SCOPED_KEYS) {
    const legacy = localStorage.getItem(key);
    if (legacy === null) continue;
    const scoped = `${key}#${first.id}`;
    if (localStorage.getItem(scoped) === null) localStorage.setItem(scoped, legacy);
    localStorage.removeItem(key);
  }
}

/** localStorage key for `key`, scoped to the active business. */
export function bizKey(key: string): string {
  ensureMigrated();
  const id = useAuth.getState().activeBusinessId;
  return id ? `${key}#${id}` : key;
}

/**
 * True for the first business ever created — the only one that gets demo
 * seeds (reviews, templates, employees, GBP/website demo content).
 */
export function isDemoBusiness(): boolean {
  ensureMigrated();
  const { activeBusinessId, businesses } = useAuth.getState();
  if (!activeBusinessId) return businesses.length === 0;
  return businesses[0]?.id === activeBusinessId;
}

/** The active business record, or null while none is selected. */
export function activeBusiness(): Business | null {
  const { businesses, activeBusinessId } = useAuth.getState();
  return businesses.find((b) => b.id === activeBusinessId) ?? null;
}

/** Active business display name (neutral fallback when none is selected). */
export function businessName(): string {
  return activeBusiness()?.name ?? "My Business";
}

/** URL/domain-safe slug of the active business name (e.g. "Sunny Café" → "sunny-cafe"). */
export function businessSlug(): string {
  return (
    businessName()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "my-business"
  );
}
