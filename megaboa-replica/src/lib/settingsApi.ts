import type {
  AccountProfile,
  AiUsageEntry,
  BillingInfo,
  BillingState,
  IntegrationState,
  LocationExtra,
  MessageHistoryEntry,
  MonthlyUsage,
  NotificationPrefs,
  PlanDef,
  PlanId,
  TeamMember,
} from "../types";
import { apiFetch } from "./http";
import { useAuth } from "../store/auth";
import { businessName } from "./scope";
import { PLANS, planFor } from "./plans";
import { locationIdForBusiness, NOTIFICATION_EVENTS } from "../data/seedSettings";

/**
 * Phase 5 API client — Settings (limits, billing, account, team,
 * notifications, history, integrations, location extras) now live on the
 * Express backend (server/routes/settings.ts), like every earlier phase.
 * Exported names and signatures are unchanged, so no page edits were needed.
 *
 * The plan catalog (`PLANS`/`planFor`) and the History label maps are pure
 * data and stay here (catalog shared with the server via lib/plans.ts).
 * `logAiUsage` / `logMessage` / `recordUsage` became awaited POSTs — all
 * three call sites are inside async API functions.
 */

export { PLANS, planFor };
export { NOTIFICATION_EVENTS };

/** Active business id — route guards guarantee one is selected. */
function bizId(): string {
  const id = useAuth.getState().activeBusinessId;
  if (!id) throw new Error("No business selected.");
  return id;
}

const withBiz = () => `businessId=${encodeURIComponent(bizId())}`;

/* ---------------- limits / usage ---------------- */

export async function apiGetLimits(): Promise<{ usage: MonthlyUsage; plan: PlanDef }> {
  return apiFetch(`/limits?${withBiz()}`);
}

/** Bump a monthly usage counter on the server (called from other modules). */
export async function recordUsage(channel: keyof MonthlyUsage, amount: number): Promise<void> {
  await apiFetch("/usage", { method: "POST", body: { businessId: bizId(), channel, amount } });
}

/**
 * Record an AI action in History (AI tab) and consume the monthly token
 * quota. Called by the review-reply generator and the chat planner so the
 * History page reflects real activity from every phase.
 */
export async function logAiUsage(feature: string, tokens: number): Promise<void> {
  await apiFetch("/history/ai", { method: "POST", body: { businessId: bizId(), feature, tokens } });
}

/** Record a sent message in History (Messages tab); channel usage bumps separately. */
export async function logMessage(entry: Omit<MessageHistoryEntry, "id">): Promise<void> {
  await apiFetch("/history/message", { method: "POST", body: { businessId: bizId(), entry } });
}

/* ---------------- billing ---------------- */

export async function apiGetBilling(): Promise<{ state: BillingState; plan: PlanDef }> {
  return apiFetch(`/billing?${withBiz()}`);
}

export async function apiSelectPlan(planId: PlanId): Promise<BillingState> {
  return apiFetch("/billing/plan", { method: "POST", body: { businessId: bizId(), planId } });
}

/** Adds the $10 / 1,000 credit top-up from the Add Funds dialog. */
export async function apiAddFunds(): Promise<BillingState> {
  return apiFetch("/billing/funds", { method: "POST", body: { businessId: bizId() } });
}

export async function apiApplyCoupon(code: string): Promise<BillingState> {
  try {
    return await apiFetch("/billing/coupon", { method: "POST", body: { businessId: bizId(), code } });
  } catch (err) {
    // Re-throw with a stable marker so callers can recognise the 400.
    if ((err as { status?: number }).status === 400) throw new Error("invalidCoupon");
    throw err;
  }
}

/* ---------------- account ---------------- */

export async function apiGetAccount(): Promise<AccountProfile> {
  return apiFetch(`/account?${withBiz()}`);
}

export async function apiSaveAccount(patch: Partial<AccountProfile>): Promise<AccountProfile> {
  return apiFetch("/account", { method: "PATCH", body: { businessId: bizId(), patch } });
}

export async function apiSaveBillingInfo(info: BillingInfo): Promise<AccountProfile> {
  return apiFetch("/account/billing-info", { method: "PUT", body: { businessId: bizId(), info } });
}

export async function apiRegenerateApiKey(): Promise<AccountProfile> {
  return apiFetch("/account/regenerate-key", { method: "POST", body: { businessId: bizId() } });
}

/* ---------------- team ---------------- */

export async function apiGetTeam(): Promise<TeamMember[]> {
  return apiFetch(`/team?${withBiz()}`);
}

export async function apiSaveTeamMember(member: TeamMember): Promise<TeamMember[]> {
  return apiFetch("/team", { method: "POST", body: { businessId: bizId(), member } });
}

export async function apiDeleteTeamMember(id: string): Promise<TeamMember[]> {
  return apiFetch(`/team/${id}?${withBiz()}`, { method: "DELETE" });
}

/* ---------------- notifications ---------------- */

export async function apiGetNotifications(): Promise<NotificationPrefs> {
  return apiFetch(`/notifications?${withBiz()}`);
}

export async function apiSaveNotifications(prefs: NotificationPrefs): Promise<NotificationPrefs> {
  return apiFetch("/notifications", { method: "PUT", body: { businessId: bizId(), prefs } });
}

/* ---------------- history ---------------- */

export interface HistoryData {
  messages: MessageHistoryEntry[];
  ai: AiUsageEntry[];
}

export async function apiGetHistory(): Promise<HistoryData> {
  return apiFetch(`/history?${withBiz()}`);
}

/** Feature labels + descriptions captured from the real History copy. */
export const AI_FEATURES: Record<string, { label: string; desc: string }> = {
  review_insights: { label: "AI Sentiment Analysis", desc: "Review analysis to understand what customers think." },
  ai_rank_analysis: { label: "AI Ranking", desc: "Analysis of the business visibility on AI platforms." },
  review_reply: { label: "AI Review Reply", desc: "Personalized reply to a customer review." },
  auto_review_reply: { label: "AI Review Reply", desc: "Automatic reply to customer reviews." },
  feedback_reply: { label: "AI Feedback Reply", desc: "Personalized reply to a customer feedback." },
  review_suggestion: { label: "AI Review Suggestion", desc: "Suggested text for a customer review." },
  share_caption: { label: "AI Social Caption", desc: "Social caption to share a review." },
  geo_strategy: { label: "AI Blog Strategy", desc: "Ideas for local blog content." },
  geo_article: { label: "AI Blog Article", desc: "Blog article written for the business." },
  geo_article_caption: { label: "AI Blog Caption", desc: "Social caption to share a blog article." },
  geo_article_cover: { label: "AI Blog Cover", desc: "Cover image for a blog article." },
  ai_chat_message: { label: "AI Chat Message", desc: "AI assistant reply in the chat." },
  ai_chat_title: { label: "AI Chat Title", desc: "Title for an AI chat conversation." },
  ai_context_completion: { label: "AI Context Completion", desc: "AI reply based on business information." },
};

export const HISTORY_STATUS_LABEL: Record<string, string> = {
  not_sent: "Not sent",
  scheduled: "Scheduled",
  sent: "Sent",
  delivered: "Delivered",
  sending_failed: "Sending Failed",
  delivery_failed: "Delivery Failed",
  skipped: "Skipped",
};

/* ---------------- integrations ---------------- */

export async function apiGetIntegrations(): Promise<IntegrationState> {
  return apiFetch(`/integrations?${withBiz()}`);
}

export async function apiSaveIntegrations(next: IntegrationState): Promise<IntegrationState> {
  return apiFetch("/integrations", { method: "PUT", body: { businessId: bizId(), state: next } });
}

/* ---------------- location extras ---------------- */

/** Stable id per location name (mirrors the real copyable Location ID). */
export function locationIdFor(name: string): string {
  return locationIdForBusiness(businessName(), name);
}

export type LocationsEx = Record<string, LocationExtra>;

export async function apiGetLocationsEx(): Promise<LocationsEx> {
  return apiFetch(`/locations-ex?${withBiz()}`);
}

export async function apiUpdateLocationEx(name: string, patch: Partial<LocationExtra>): Promise<LocationsEx> {
  return apiFetch("/locations-ex", { method: "POST", body: { businessId: bizId(), name, patch } });
}

export async function apiRemoveLocationEx(name: string): Promise<LocationsEx> {
  return apiFetch(`/locations-ex?${withBiz()}&name=${encodeURIComponent(name)}`, { method: "DELETE" });
}

/* ---------------- backup & restore ---------------- */

/** Download a full-store backup as a .json file (Settings → Backup). */
export async function apiDownloadBackup(): Promise<void> {
  const token = useAuth.getState().session?.token ?? null;
  const res = await fetch("/api/backup", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let message = `Request failed (${res.status}).`;
    try {
      message = ((await res.json()) as { error?: string }).error ?? message;
    } catch {
      /* non-JSON error body */
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `megaboa-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Replace the whole store with an uploaded backup snapshot. */
export async function apiRestoreBackup(snapshot: unknown): Promise<{ ok: boolean; users: number; businesses: number }> {
  return apiFetch("/backup/restore", { method: "POST", body: { store: snapshot } });
}
