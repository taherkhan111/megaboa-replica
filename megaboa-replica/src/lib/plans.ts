import type { PlanDef, PlanFeatures, PlanId } from "../types";

/**
 * Phase 5 plan catalog — shared pure module: the Settings pages read it
 * through `settingsApi` and the server (server/routes/settings.ts) uses it
 * to answer /limits and /billing with the active plan.
 *
 * Mirrors the plan metadata captured from the real app bundle (Gold $49 /
 * Silver $29 / Bronze $9 per location per month, with their real quotas and
 * location limits). The Free plan is invented: the real free-plan table is
 * served live from /pricing-table/{id} and was not capturable.
 */

const F = (over: Partial<PlanFeatures>): PlanFeatures => ({
  reviews: false,
  listing: false,
  social: false,
  widget: false,
  campaigns: false,
  website: false,
  replyAgent: false,
  shareAgent: false,
  geoAgent: false,
  aiChat: false,
  smsChannel: false,
  emailChannel: false,
  whatsappChannel: false,
  billingSection: false,
  allowCoupons: false,
  disableBranding: false,
  ...over,
});

/** Ordered cheapest → most expensive; ids match the real product ids. */
export const PLANS: PlanDef[] = [
  {
    id: "free",
    name: "Free Plan",
    color: "#1DBF73",
    price: 0,
    locationLimit: 1,
    trialDays: 0,
    quotas: { sms: 10, email: 100, whatsapp: 0, aiTokens: 10_000 },
    features: F({ reviews: true, listing: true, smsChannel: true, emailChannel: true }),
  },
  {
    id: "bronze",
    name: "Bronze Plan",
    color: "#CD7F32",
    price: 9,
    locationLimit: 2,
    trialDays: 7,
    quotas: { sms: 5, email: 50, whatsapp: 15, aiTokens: 100_000 },
    features: F({ reviews: true, listing: true, emailChannel: true, replyAgent: true }),
  },
  {
    id: "silver",
    name: "Silver Plan",
    color: "#C0C0C0",
    price: 29,
    locationLimit: 5,
    trialDays: 7,
    quotas: { sms: 20, email: 100, whatsapp: 50, aiTokens: 100_000 },
    features: F({
      reviews: true,
      listing: true,
      social: true,
      smsChannel: true,
      emailChannel: true,
      replyAgent: true,
    }),
  },
  {
    id: "gold",
    name: "Gold Plan",
    color: "#FF5733",
    price: 49,
    locationLimit: 10,
    trialDays: 14,
    quotas: { sms: 100, email: 1000, whatsapp: 150, aiTokens: 1_000_000 },
    features: F({
      reviews: true,
      listing: true,
      social: true,
      widget: true,
      campaigns: true,
      website: true,
      replyAgent: true,
      shareAgent: true,
      geoAgent: true,
      aiChat: true,
      smsChannel: true,
      emailChannel: true,
      whatsappChannel: true,
      billingSection: true,
      allowCoupons: true,
      disableBranding: true,
    }),
  },
];

export function planFor(id: PlanId): PlanDef {
  return PLANS.find((p) => p.id === id) ?? PLANS[0];
}
