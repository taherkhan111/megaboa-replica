import type { Contact, Employee, OptInSettings, WidgetSettings } from "../types";
import { apiFetch } from "./http";
import { useAuth } from "../store/auth";
import { businessSlug } from "./scope";

/**
 * Phase 2B API client — employees, widget settings and opt-in settings now
 * live on the Express backend (server/routes/*), the same way Phase 1 and
 * Phase 2 moved their families. Exported names and signatures are unchanged,
 * so no page edits were needed. `widgetEmbedCode` stays a pure client helper
 * (it just renders a snippet from the active business's slug).
 */

/** Active business id — route guards guarantee one is selected. */
function bizId(): string {
  const id = useAuth.getState().activeBusinessId;
  if (!id) throw new Error("No business selected.");
  return id;
}

const withBiz = () => `businessId=${encodeURIComponent(bizId())}`;

/* ---------------- employees ---------------- */

export async function apiGetEmployees(): Promise<Employee[]> {
  return apiFetch(`/employees?${withBiz()}`);
}

export async function apiSaveEmployee(emp: Employee): Promise<Employee[]> {
  return apiFetch("/employees", { method: "POST", body: { businessId: bizId(), employee: emp } });
}

export async function apiDeleteEmployee(id: string): Promise<Employee[]> {
  return apiFetch(`/employees/${id}`, { method: "DELETE" });
}

/* ---------------- widget settings ---------------- */

export async function apiGetWidgetSettings(): Promise<WidgetSettings> {
  return apiFetch(`/widgets?${withBiz()}`);
}

export async function apiSaveWidgetSettings(s: WidgetSettings): Promise<WidgetSettings> {
  return apiFetch("/widgets", { method: "PUT", body: { businessId: bizId(), settings: s } });
}

export function widgetEmbedCode(s: WidgetSettings, business = businessSlug()): string {
  return [
    `<div data-mb-widget data-type="${s.type}" data-business="${business}"`,
    `     data-min-rating="${s.minRating}" data-sources="${s.sources.join(",")}"></div>`,
    `<script src="https://embed.mylocalbusiness.io/widgets/production/latest/widgets.js" async></script>`,
  ].join("\n");
}

/* ---------------- opt-in page ---------------- */

export async function apiGetOptInSettings(): Promise<OptInSettings> {
  return apiFetch(`/optin?${withBiz()}`);
}

export async function apiSaveOptInSettings(s: OptInSettings): Promise<OptInSettings> {
  return apiFetch("/optin", { method: "PUT", body: { businessId: bizId(), settings: s } });
}

/** Public opt-in submission → the server creates the Newsletter contact and records it. */
export async function apiSubmitOptIn(data: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
}): Promise<{ contact: Contact; redirectReviewLink: boolean }> {
  return apiFetch("/optin/submit", { method: "POST", body: { businessId: bizId(), data } });
}
