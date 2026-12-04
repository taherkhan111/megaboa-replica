import type {
  Campaign,
  Contact,
  QuickRequest,
  ReviewLinkSettings,
  Template,
} from "../types";
import { apiFetch } from "./http";
import { useAuth } from "../store/auth";
import { logMessage, recordUsage } from "./settingsApi";

/**
 * Phase 2 API client — contacts, templates, campaigns, quick requests and
 * the review link now live on the Express backend (server/routes/*), the
 * same way Phase 1 moved auth/businesses/reviews. Exported names and
 * signatures are unchanged, so no page edits were needed. The quick-send
 * mirror into Settings → History + channel usage (Phase 5 mock) stays
 * client-side, exactly like logAiUsage for AI replies.
 */

/** Active business id — route guards guarantee one is selected. */
function bizId(): string {
  const id = useAuth.getState().activeBusinessId;
  if (!id) throw new Error("No business selected.");
  return id;
}

const withBiz = () => `businessId=${encodeURIComponent(bizId())}`;

/* ---------------- contacts ---------------- */

export async function apiGetContacts(): Promise<Contact[]> {
  return apiFetch(`/contacts?${withBiz()}`);
}

export async function apiSaveContact(contact: Contact): Promise<Contact[]> {
  return apiFetch("/contacts", { method: "POST", body: { businessId: bizId(), contact } });
}

export async function apiDeleteContact(id: string): Promise<Contact[]> {
  return apiFetch(`/contacts/${id}`, { method: "DELETE" });
}

/** Posts the raw CSV; the server parses header First Name,Last Name,Phone,Email,Service Date,Service Time,Tag. */
export async function apiImportContactsCsv(csv: string): Promise<{ list: Contact[]; imported: number; skipped: number }> {
  return apiFetch("/contacts/import", { method: "POST", body: { businessId: bizId(), csv } });
}

/* ---------------- templates ---------------- */

export async function apiGetTemplates(): Promise<Template[]> {
  return apiFetch(`/templates?${withBiz()}`);
}

export async function apiSaveTemplate(template: Template): Promise<Template[]> {
  return apiFetch("/templates", { method: "POST", body: { businessId: bizId(), template } });
}

export async function apiDeleteTemplate(id: string): Promise<Template[]> {
  return apiFetch(`/templates/${id}`, { method: "DELETE" });
}

/* ---------------- campaigns ---------------- */

export async function apiGetCampaigns(): Promise<Campaign[]> {
  return apiFetch(`/campaigns?${withBiz()}`);
}

export async function apiCreateCampaign(campaign: Campaign): Promise<Campaign[]> {
  return apiFetch("/campaigns", { method: "POST", body: { businessId: bizId(), campaign } });
}

export async function apiDeleteCampaign(id: string): Promise<Campaign[]> {
  return apiFetch(`/campaigns/${id}`, { method: "DELETE" });
}

/* ---------------- quick requests ---------------- */

export async function apiGetQuickRequests(): Promise<QuickRequest[]> {
  return apiFetch(`/quick-requests?${withBiz()}`);
}

export async function apiSendQuickRequest(request: QuickRequest): Promise<QuickRequest[]> {
  const list = await apiFetch<QuickRequest[]>("/quick-requests", {
    method: "POST",
    body: { businessId: bizId(), request },
  });
  // Mirror the send into Settings → History (Messages tab) + channel usage
  // — both server-owned since Phase 5.
  const recipient = request.recipientNames[0] ?? "";
  await logMessage({
    contactName: recipient || "Unknown",
    contactMethod: recipient || "—",
    channel: request.channel,
    category: "quick_request",
    date: request.date,
    status: request.status === "Scheduled" ? "scheduled" : request.status === "Delivered" ? "delivered" : "sent",
    message: `Quick request via ${request.channel} — template "${request.templateName}"`,
  });
  await recordUsage(request.channel === "WhatsApp" ? "whatsapp" : request.channel === "Email" ? "email" : "sms", Math.max(1, request.recipientNames.length));
  return list;
}

/* ---------------- review link ---------------- */

export async function apiGetReviewLink(): Promise<ReviewLinkSettings> {
  return apiFetch(`/review-link?${withBiz()}`);
}

export async function apiSaveReviewLink(settings: ReviewLinkSettings): Promise<ReviewLinkSettings> {
  return apiFetch("/review-link", { method: "PUT", body: { businessId: bizId(), settings } });
}
