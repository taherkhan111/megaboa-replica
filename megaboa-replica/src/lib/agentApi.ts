import type {
  AgentActivity,
  AgentArticle,
  AgentSettings,
  AgentTopic,
  BulkReplyJob,
  Conversation,
  LibraryPhoto,
  Review,
} from "../types";
import { apiFetch } from "./http";
import { useAuth } from "../store/auth";
import { apiGetReviews } from "./mockApi";
import { apiSaveSocialPost } from "./visibilityApi";
import { logAiUsage } from "./settingsApi";
import { businessSlug } from "./scope";

/**
 * Phase 4 API client — agent settings, GEO topics/articles, activity feed,
 * cover library, bulk reply and chat conversations now live on the Express
 * backend (server/routes/agents.ts), like every earlier phase. Exported
 * names and signatures are unchanged, so no page edits were needed.
 *
 * Two things stay client-side on purpose: `apiBulkReplyTargets` is a pure
 * filter over reviews the page already has, and `planChatReply` re-attaches
 * the tool side effect (share-to-social) to the server's deterministic
 * plan, logging AI usage into the Phase 5 mock as before.
 */

/** Active business id — route guards guarantee one is selected. */
function bizId(): string {
  const id = useAuth.getState().activeBusinessId;
  if (!id) throw new Error("No business selected.");
  return id;
}

const withBiz = () => `businessId=${encodeURIComponent(bizId())}`;

/* ---------------- settings ---------------- */

export async function apiGetAgentSettings(): Promise<AgentSettings> {
  return apiFetch(`/agent-settings?${withBiz()}`);
}

export async function apiSaveAgentSettings(settings: AgentSettings): Promise<AgentSettings> {
  return apiFetch("/agent-settings", { method: "PUT", body: { businessId: bizId(), settings } });
}

/* ---------------- topics (GEO) ---------------- */

export async function apiGetTopics(): Promise<AgentTopic[]> {
  return apiFetch(`/topics?${withBiz()}`);
}

export async function apiSaveTopic(topic: AgentTopic): Promise<AgentTopic[]> {
  return apiFetch("/topics", { method: "POST", body: { businessId: bizId(), topic } });
}

export async function apiDeleteTopic(id: string): Promise<AgentTopic[]> {
  return apiFetch(`/topics/${id}?${withBiz()}`, { method: "DELETE" });
}

export async function apiMoveTopic(id: string, dir: -1 | 1): Promise<AgentTopic[]> {
  return apiFetch(`/topics/${id}/move`, { method: "POST", body: { businessId: bizId(), dir } });
}

/* ---------------- articles (GEO) ---------------- */

export async function apiGetArticles(): Promise<AgentArticle[]> {
  return apiFetch(`/articles?${withBiz()}`);
}

export async function apiSaveArticle(article: AgentArticle): Promise<AgentArticle[]> {
  return apiFetch("/articles", { method: "POST", body: { businessId: bizId(), article } });
}

export async function apiDeleteArticle(id: string): Promise<AgentArticle[]> {
  return apiFetch(`/articles/${id}?${withBiz()}`, { method: "DELETE" });
}

/* ---------------- activities feed ---------------- */

export async function apiGetActivities(): Promise<AgentActivity[]> {
  return apiFetch(`/activities?${withBiz()}`);
}

/* ---------------- library (GEO covers) ---------------- */

export async function apiGetLibrary(): Promise<LibraryPhoto[]> {
  return apiFetch(`/library?${withBiz()}`);
}

export async function apiSaveLibraryPhoto(photo: LibraryPhoto): Promise<LibraryPhoto[]> {
  return apiFetch("/library", { method: "POST", body: { businessId: bizId(), photo } });
}

export async function apiDeleteLibraryPhoto(id: string): Promise<LibraryPhoto[]> {
  return apiFetch(`/library/${id}?${withBiz()}`, { method: "DELETE" });
}

/* ---------------- bulk reply (SEO) ---------------- */

export async function apiGetBulkReply(): Promise<BulkReplyJob> {
  return apiFetch(`/bulk-reply?${withBiz()}`);
}

/** Reviews the SEO Agent would reply to: unreplied Google reviews. */
export async function apiBulkReplyTargets(reviews: Review[]): Promise<Review[]> {
  return reviews.filter((r) => !r.replied && r.source === "Google");
}

/** The server recomputes the eligible reviews from its own list — the
 *  targets argument is accepted for signature compatibility. */
export async function apiStartBulkReply(_targets: Review[]): Promise<BulkReplyJob> {
  return apiFetch("/bulk-reply/start", { method: "POST", body: { businessId: bizId() } });
}

export async function apiStopBulkReply(_job: BulkReplyJob): Promise<BulkReplyJob> {
  return apiFetch("/bulk-reply/stop", { method: "POST", body: { businessId: bizId() } });
}

export async function apiBulkReplyTick(_job: BulkReplyJob): Promise<{ job: BulkReplyJob }> {
  return apiFetch("/bulk-reply/tick", { method: "POST", body: { businessId: bizId() } });
}

export async function apiResetBulkReply(): Promise<BulkReplyJob> {
  return apiFetch("/bulk-reply/reset", { method: "POST", body: { businessId: bizId() } });
}

/* ---------------- chat ---------------- */

export async function apiGetConversations(): Promise<Conversation[]> {
  return apiFetch(`/conversations?${withBiz()}`);
}

export async function apiSaveConversation(conversation: Conversation): Promise<Conversation[]> {
  return apiFetch("/conversations", { method: "POST", body: { businessId: bizId(), conversation } });
}

export async function apiDeleteConversation(id: string): Promise<Conversation[]> {
  return apiFetch(`/conversations/${id}?${withBiz()}`, { method: "DELETE" });
}

export interface ChatToolProposal {
  name: string;
  args: Record<string, string | number | boolean>;
  /** text shown after the tool finishes */
  resultText: string;
  /** side effect run on approval (attached client-side after planning) */
  apply?: () => Promise<void>;
}

export interface ChatPlan {
  text: string;
  tool?: ChatToolProposal;
}

/** Side effects for the tools the server can propose (the server returns
 *  name/args/resultText only — closures can't cross HTTP). */
const TOOL_APPLY: Record<string, (() => Promise<void>) | undefined> = {
  share_review_to_social: async () => {
    const reviews = await apiGetReviews();
    const best = [...reviews]
      .filter((r) => r.rating >= 5 && r.text)
      .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (!best) return;
    const caption = `${best.text.slice(0, 120)}${best.text.length > 120 ? "…" : ""} — ${best.reviewerName} ⭐⭐⭐⭐⭐ #${businessSlug()}`;
    await apiSaveSocialPost({
      id: `sp_${Date.now()}`,
      type: "Post",
      platforms: ["Facebook", "Instagram"],
      description: caption,
      mediaEmoji: "⭐",
      status: "Published",
      date: new Date().toISOString().slice(0, 16).replace("T", " "),
    });
  },
};

/**
 * Deterministic intent router standing in for the LLM — the plan itself is
 * computed server-side from live business data (server/routes/agents.ts).
 * Every assistant turn still consumes AI tokens from the monthly quota and
 * is recorded in Settings → History (AI tab).
 */
export async function planChatReply(userText: string): Promise<ChatPlan> {
  const plan = (await apiFetch("/chat/plan", {
    method: "POST",
    body: { businessId: bizId(), text: userText },
  })) as ChatPlan;
  await logAiUsage("ai_chat_message", 280 + (userText.length % 7) * 45);
  if (plan.tool) plan.tool.apply = TOOL_APPLY[plan.tool.name];
  return plan;
}
