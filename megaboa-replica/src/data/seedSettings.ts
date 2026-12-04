import type {
  AiUsageEntry,
  BillingInfo,
  BillingState,
  IntegrationState,
  LocationExtra,
  MessageHistoryEntry,
  MonthlyUsage,
  NotificationPrefs,
  TeamMember,
} from "../types";

/**
 * Phase 5 demo seeds + neutral defaults — limits/usage, billing, team,
 * account billing info, notifications, history, integrations and location
 * extras. Server-owned now (server/routes/settings.ts): the demo business
 * gets these on read, every other business starts neutral. Pure data, safe
 * to import from both the client and the server.
 */

/* ---------------- limits / usage ---------------- */

export const demoUsage: MonthlyUsage = { sms: 42, email: 613, whatsapp: 27, aiTokens: 412_500 };
export const emptyUsage: MonthlyUsage = { sms: 0, email: 0, whatsapp: 0, aiTokens: 0 };

/* ---------------- billing ---------------- */

export const demoBilling: BillingState = { planId: "gold", credits: 4250, coupon: null };
export const freeBilling: BillingState = { planId: "free", credits: 0, coupon: null };

export const VALID_COUPONS = ["WELCOME10", "SAVE20", "MEGABOA50"];

/* ---------------- account ---------------- */

export const demoBillingInfo: BillingInfo = {
  email: "hello@sunnycafe.com",
  line1: "142 Atlantic Ave",
  line2: "",
  city: "Brooklyn",
  state: "NY",
  postalCode: "11201",
  country: "United States",
  isBusiness: true,
  legalName: "Sunny Café LLC",
  taxId: "",
};

/** Neutral display name derived from the session email (no invented identity). */
export function fullNameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  return local
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/* ---------------- team ---------------- */

export const demoTeam: TeamMember[] = [
  {
    id: "tm_1",
    fullName: "Sofia Marino",
    email: "sofia@sunnycafe.com",
    role: "Staff",
    language: "English",
    locations: ["Sunny Café — Brooklyn"],
    welcomeEmail: true,
  },
  {
    id: "tm_2",
    fullName: "Diego Alvarez",
    email: "diego@sunnycafe.com",
    role: "Staff",
    language: "Spanish",
    locations: ["Sunny Café — Brooklyn"],
    welcomeEmail: false,
  },
];

/* ---------------- notifications ---------------- */

export const NOTIFICATION_EVENTS = [
  "new_review",
  "daily_summary",
  "private_feedback",
  "plan_limit_warning",
  "plan_limit_reached",
  "contact_form",
  "no_reviews_7_days",
  "no_reviews_14_days",
  "auto_share",
  "auto_reply",
  "monthly_insights",
  "video_testimonials",
  "article_generation",
  "article_publication",
  "google_token_expired",
] as const;

/** Baseline: only review + plan-limit alerts on by default. */
export function defaultNotificationEvents(): Record<string, boolean> {
  const events: Record<string, boolean> = {};
  for (const key of NOTIFICATION_EVENTS) {
    events[key] = key === "new_review" || key === "plan_limit_warning" || key === "plan_limit_reached";
  }
  return events;
}

export const demoNotificationPrefs = (): NotificationPrefs => ({
  events: { ...defaultNotificationEvents(), daily_summary: true, auto_reply: true, monthly_insights: true },
  emails: ["hello@sunnycafe.com"],
  pushEnabled: false,
});

export const neutralNotificationPrefs = (): NotificationPrefs => ({
  events: defaultNotificationEvents(),
  emails: [],
  pushEnabled: false,
});

/* ---------------- history ---------------- */

export function demoMessages(): MessageHistoryEntry[] {
  return [
    {
      id: "mh_1",
      contactName: "Elena Rossi",
      contactMethod: "+1 917-555-0134",
      channel: "SMS",
      category: "quick_request",
      date: "2026-11-18 09:15",
      status: "delivered",
      message: "Hi Elena! Thanks for visiting Sunny Café. We'd love to hear about your experience: {Review Link}",
    },
    {
      id: "mh_2",
      contactName: "Marcus Webb",
      contactMethod: "marcus.webb@example.com",
      channel: "Email",
      category: "campaign",
      date: "2026-11-17 14:02",
      status: "delivered",
      message: "Thank you for choosing Sunny Café! It would mean the world to us if you could share your experience in a quick review.",
    },
    {
      id: "mh_3",
      contactName: "Priya Nair",
      contactMethod: "+1 347-555-0192",
      channel: "WhatsApp",
      category: "reminder",
      date: "2026-11-16 10:41",
      status: "sent",
      message: "Just a friendly reminder — we'd love your feedback on your last visit. It takes less than a minute!",
    },
    {
      id: "mh_4",
      contactName: "Tom Becker",
      contactMethod: "+1 718-555-0177",
      channel: "SMS",
      category: "quick_request",
      date: "2026-11-15 16:20",
      status: "delivery_failed",
      message: "Hi Tom! Thanks for visiting Sunny Café. We'd love to hear about your experience: {Review Link}",
    },
    {
      id: "mh_5",
      contactName: "Ana Souza",
      contactMethod: "ana.souza@example.com",
      channel: "Email",
      category: "private_feedback",
      date: "2026-11-14 08:55",
      status: "delivered",
      message: "Thanks for sharing your private feedback with us — our team is already on it.",
    },
    {
      id: "mh_6",
      contactName: "James Kim",
      contactMethod: "+1 929-555-0165",
      channel: "SMS",
      category: "campaign",
      date: "2026-11-20 09:00",
      status: "scheduled",
      message: "We miss you at Sunny Café! Here's 10% off your next visit — leave us a review and tell us how we did.",
    },
  ];
}

export function demoAiUsage(): AiUsageEntry[] {
  return [
    { id: "ai_1", feature: "geo_article", date: "2026-11-18 11:24", tokens: 5100 },
    { id: "ai_2", feature: "review_reply", date: "2026-11-18 09:16", tokens: 742 },
    { id: "ai_3", feature: "review_insights", date: "2026-11-17 22:00", tokens: 1240 },
    { id: "ai_4", feature: "ai_chat_message", date: "2026-11-17 10:12", tokens: 412 },
    { id: "ai_5", feature: "share_caption", date: "2026-11-16 15:47", tokens: 388 },
    { id: "ai_6", feature: "ai_rank_analysis", date: "2026-11-15 22:00", tokens: 950 },
    { id: "ai_7", feature: "auto_review_reply", date: "2026-11-15 09:16", tokens: 690 },
  ];
}

/** Shape of the persisted history record (`mb.history` → server). */
export interface HistoryLog {
  messages: MessageHistoryEntry[];
  ai: AiUsageEntry[];
}

export const demoHistory = (): HistoryLog => ({ messages: demoMessages(), ai: demoAiUsage() });
export const emptyHistory = (): HistoryLog => ({ messages: [], ai: [] });

/* ---------------- integrations ---------------- */

export const demoIntegrations = (): IntegrationState => ({
  reviewSites: {
    google: { connected: true, account: "hello@sunnycafe.com" },
    yelp: { connected: true, url: "https://www.yelp.com/biz/sunny-cafe-brooklyn" },
  },
  social: {
    facebook: { connected: true, account: "Sunny Café" },
    instagram: { connected: true, account: "@sunnycafe" },
  },
  whatsapp: { connected: true, account: "+1 718-555-0142" },
  smtp: null,
  twilio: null,
});

export const neutralIntegrations = (googleAccount: string): IntegrationState => ({
  reviewSites: { google: { connected: true, account: googleAccount } },
  social: {},
  whatsapp: null,
  smtp: null,
  twilio: null,
});

/* ---------------- location extras ---------------- */

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return h;
}

/** Stable id per location name (mirrors the real copyable Location ID). */
export function locationIdForBusiness(businessName: string, name: string): string {
  return `loc_${Math.abs(hashCode(`${businessName}::${name}`)).toString(36)}`;
}

export const demoLocationsEx = (businessName: string): Record<string, LocationExtra> => ({
  "Sunny Café — Brooklyn": {
    id: locationIdForBusiness(businessName, "Sunny Café — Brooklyn"),
    twoWaySms: true,
    twoWayNumber: "+1 718-555-0142",
  },
});
