import { randomBytes } from "node:crypto";
import { Router } from "express";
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
  TeamMember,
} from "../../src/types";
import { planFor, PLANS } from "../../src/lib/plans";
import {
  demoBilling,
  demoBillingInfo,
  demoHistory,
  demoIntegrations,
  demoLocationsEx,
  demoNotificationPrefs,
  demoTeam,
  demoUsage,
  emptyHistory,
  emptyUsage,
  freeBilling,
  fullNameFromEmail,
  locationIdForBusiness,
  neutralIntegrations,
  neutralNotificationPrefs,
  VALID_COUPONS,
  type HistoryLog,
} from "../../src/data/seedSettings";
import { commit, db } from "../store";
import { DEMO_BUSINESS_ID } from "../seed";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId } from "./util";

/**
 * Phase 5 — Settings: limits/usage, billing, account, team, notifications,
 * history, integrations and location extras. Mounted at /api (keep AFTER
 * the specific prefixes in index.ts, BEFORE the bare /api routers).
 *
 * Saved state wins; otherwise the demo business gets its seed content and
 * every other business starts neutral — same semantics as the old
 * localStorage mock (src/data/seedSettings.ts holds both sides).
 */

export const settingsRouter = Router();
settingsRouter.use(requireAuth);

const USAGE_CHANNELS: (keyof MonthlyUsage)[] = ["sms", "email", "whatsapp", "aiTokens"];

/* ---------------- helpers (read defaults without persisting) ---------------- */

function usageFor(bizId: string): MonthlyUsage {
  const saved = db().limits[bizId];
  if (saved) return saved;
  return structuredClone(bizId === DEMO_BUSINESS_ID ? demoUsage : emptyUsage);
}

function billingFor(bizId: string): BillingState {
  const saved = db().billing[bizId];
  if (saved) return saved;
  return { ...(bizId === DEMO_BUSINESS_ID ? demoBilling : freeBilling) };
}

function historyFor(bizId: string): HistoryLog {
  const saved = db().history[bizId];
  if (saved) return saved;
  return bizId === DEMO_BUSINESS_ID ? demoHistory() : emptyHistory();
}

function notificationsFor(bizId: string): NotificationPrefs {
  const saved = db().notifications[bizId];
  if (saved) return saved;
  return bizId === DEMO_BUSINESS_ID ? demoNotificationPrefs() : neutralNotificationPrefs();
}

function integrationsFor(bizId: string): IntegrationState {
  const saved = db().integrations[bizId];
  if (saved) return saved;
  const googleAccount = db().businesses.find((b) => b.id === bizId)?.googleAccount ?? "";
  return bizId === DEMO_BUSINESS_ID ? demoIntegrations() : neutralIntegrations(googleAccount);
}

function staffFor(bizId: string): TeamMember[] {
  const saved = db().team[bizId];
  if (saved) return saved;
  return bizId === DEMO_BUSINESS_ID ? structuredClone(demoTeam) : [];
}

/** The account, creating + persisting it on first read so the API key stays stable. */
function accountFor(bizId: string, email: string): AccountProfile {
  const saved = db().account[bizId];
  if (saved) return saved;
  const fresh: AccountProfile = {
    fullName: fullNameFromEmail(email),
    language: "English",
    apiKey: `mb_live_sk_${randomBytes(16).toString("hex")}`,
    billingInfo: null,
  };
  if (bizId === DEMO_BUSINESS_ID) fresh.billingInfo = structuredClone(demoBillingInfo);
  commit((store) => {
    store.account[bizId] = fresh;
  });
  return fresh;
}

function ownerRow(bizId: string, email: string): TeamMember {
  const account = accountFor(bizId, email);
  const business = db().businesses.find((b) => b.id === bizId);
  return {
    id: "owner",
    fullName: account.fullName,
    email,
    role: "Owner",
    language: account.language,
    locations: business?.locations ?? [],
    welcomeEmail: false,
    isYou: true,
  };
}

function nowStamp(): string {
  return new Date().toISOString().slice(0, 16).replace("T", " ");
}

/* ---------------- limits / usage ---------------- */

settingsRouter.get("/limits", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  const usage = usageFor(bizId);
  const billing = billingFor(bizId);
  res.json({ usage, plan: planFor(billing.planId) });
});

settingsRouter.post("/usage", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; channel?: keyof MonthlyUsage; amount?: number };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const channel = body.channel;
  const amount = Number(body.amount);
  if (!channel || !USAGE_CHANNELS.includes(channel) || !Number.isFinite(amount) || amount <= 0) {
    return res.status(400).json({ error: "channel and a positive amount are required." });
  }
  const usage = usageFor(bizId);
  usage[channel] += amount;
  commit((store) => {
    store.limits[bizId] = usage;
  });
  res.json(usage);
});

/* ---------------- billing ---------------- */

settingsRouter.get("/billing", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  const state = billingFor(bizId);
  res.json({ state, plan: planFor(state.planId) });
});

settingsRouter.post("/billing/plan", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; planId?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  if (!PLANS.some((p) => p.id === body.planId)) return res.status(400).json({ error: "Unknown plan." });
  const state = billingFor(bizId);
  state.planId = body.planId as BillingState["planId"];
  commit((store) => {
    store.billing[bizId] = state;
  });
  res.json(state);
});

settingsRouter.post("/billing/funds", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const state = billingFor(bizId);
  state.credits += 1000; // the $10 / 1,000 credit top-up
  commit((store) => {
    store.billing[bizId] = state;
  });
  res.json(state);
});

settingsRouter.post("/billing/coupon", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; code?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const code = String(body.code ?? "").trim().toUpperCase();
  if (!VALID_COUPONS.includes(code)) return res.status(400).json({ error: "invalidCoupon" });
  const state = billingFor(bizId);
  state.coupon = code;
  commit((store) => {
    store.billing[bizId] = state;
  });
  res.json(state);
});

settingsRouter.delete("/billing/coupon", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const state = billingFor(bizId);
  state.coupon = null;
  commit((store) => {
    store.billing[bizId] = state;
  });
  res.json(state);
});

/* ---------------- account ---------------- */

settingsRouter.get("/account", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(accountFor(bizId, email));
});

settingsRouter.patch("/account", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; patch?: Partial<AccountProfile> };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const next = { ...accountFor(bizId, email), ...(body.patch ?? {}) };
  commit((store) => {
    store.account[bizId] = next;
  });
  res.json(next);
});

settingsRouter.put("/account/billing-info", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; info?: BillingInfo };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  if (!body.info || typeof body.info !== "object") return res.status(400).json({ error: "info is required." });
  const next = { ...accountFor(bizId, email), billingInfo: body.info };
  commit((store) => {
    store.account[bizId] = next;
  });
  res.json(next);
});

settingsRouter.post("/account/regenerate-key", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const next: AccountProfile = {
    ...accountFor(bizId, email),
    apiKey: `mb_live_sk_${randomBytes(16).toString("hex")}`,
  };
  commit((store) => {
    store.account[bizId] = next;
  });
  res.json(next);
});

/* ---------------- team ---------------- */

settingsRouter.get("/team", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json([ownerRow(bizId, email), ...staffFor(bizId)]);
});

settingsRouter.post("/team", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; member?: TeamMember };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const member = body.member;
  if (!member?.id) return res.status(400).json({ error: "member.id is required." });
  const list = staffFor(bizId);
  const idx = list.findIndex((m) => m.id === member.id);
  if (idx >= 0) list[idx] = member;
  else list.unshift(member);
  commit((store) => {
    store.team[bizId] = list;
  });
  res.json([ownerRow(bizId, email), ...list]);
});

settingsRouter.delete("/team/:id", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const list = staffFor(bizId).filter((m) => m.id !== req.params.id);
  commit((store) => {
    store.team[bizId] = list;
  });
  res.json([ownerRow(bizId, email), ...list]);
});

/* ---------------- notifications ---------------- */

settingsRouter.get("/notifications", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(notificationsFor(bizId));
});

settingsRouter.put("/notifications", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; prefs?: NotificationPrefs };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const prefs = body.prefs;
  if (!prefs || typeof prefs !== "object") return res.status(400).json({ error: "prefs is required." });
  commit((store) => {
    store.notifications[bizId] = prefs;
  });
  res.json(prefs);
});

/* ---------------- history ---------------- */

settingsRouter.get("/history", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(historyFor(bizId));
});

/** AI action: append to History (AI tab) + consume the monthly token quota. */
settingsRouter.post("/history/ai", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; feature?: string; tokens?: number };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const tokens = Number(body.tokens);
  if (!body.feature || !Number.isFinite(tokens) || tokens <= 0) {
    return res.status(400).json({ error: "feature and positive tokens are required." });
  }
  const history = historyFor(bizId);
  const entry: AiUsageEntry = {
    id: `ai_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    feature: body.feature,
    date: nowStamp(),
    tokens,
  };
  history.ai = [entry, ...history.ai];
  const usage = usageFor(bizId);
  usage.aiTokens += tokens;
  commit((store) => {
    store.history[bizId] = history;
    store.limits[bizId] = usage;
  });
  res.json(history);
});

/** Sent message: append to History (Messages tab); channel usage bumps separately. */
settingsRouter.post("/history/message", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; entry?: Omit<MessageHistoryEntry, "id"> };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const entry = body.entry;
  if (!entry || typeof entry !== "object") return res.status(400).json({ error: "entry is required." });
  const history = historyFor(bizId);
  history.messages = [{ ...entry, id: `mh_${Date.now()}_${Math.floor(Math.random() * 1000)}` }, ...history.messages];
  commit((store) => {
    store.history[bizId] = history;
  });
  res.json(history);
});

/* ---------------- integrations ---------------- */

settingsRouter.get("/integrations", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(integrationsFor(bizId));
});

settingsRouter.put("/integrations", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; state?: IntegrationState };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const state = body.state;
  if (!state || typeof state !== "object") return res.status(400).json({ error: "state is required." });
  commit((store) => {
    store.integrations[bizId] = state;
  });
  res.json(state);
});

/* ---------------- location extras ---------------- */

/**
 * The stored extras for this business, back-filled to cover every current
 * location (with a stable id) and pruned of locations that no longer exist.
 * Persists only when something changed — exactly like the old mock.
 */
function locationsExFor(email: string, bizId: string): Record<string, LocationExtra> | null {
  const business = ownedBusiness(email, bizId);
  if (!business) return null;
  const saved = db().locationsEx[bizId];
  const stored: Record<string, LocationExtra> = saved
    ? { ...saved }
    : bizId === DEMO_BUSINESS_ID
      ? structuredClone(demoLocationsEx(business.name))
      : {};
  let changed = !saved;
  for (const name of business.locations ?? []) {
    if (!stored[name]) {
      stored[name] = { id: locationIdForBusiness(business.name, name) };
      changed = true;
    }
  }
  for (const key of Object.keys(stored)) {
    if (business.locations && !business.locations.includes(key)) {
      delete stored[key];
      changed = true;
    }
  }
  if (changed) {
    commit((store) => {
      store.locationsEx[bizId] = stored;
    });
  }
  return stored;
}

settingsRouter.get("/locations-ex", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  const stored = locationsExFor(email, bizId);
  if (!stored) return res.status(404).json({ error: "Business not found." });
  res.json(stored);
});

settingsRouter.post("/locations-ex", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as {
    businessId?: string;
    name?: string;
    patch?: Partial<LocationExtra>;
  };
  const bizId = body.businessId ?? "";
  const stored = locationsExFor(email, bizId);
  if (!stored) return res.status(404).json({ error: "Business not found." });
  const name = body.name;
  if (!name) return res.status(400).json({ error: "name is required." });
  const business = ownedBusiness(email, bizId)!;
  const prev = stored[name];
  const patch = body.patch ?? {};
  stored[name] = { ...prev, ...patch, id: patch.id ?? prev?.id ?? locationIdForBusiness(business.name, name) };
  commit((store) => {
    store.locationsEx[bizId] = stored;
  });
  res.json(stored);
});

settingsRouter.delete("/locations-ex", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  const name = typeof req.query.name === "string" ? req.query.name : "";
  const stored = locationsExFor(email, bizId);
  if (!stored) return res.status(404).json({ error: "Business not found." });
  if (name) {
    delete stored[name];
    commit((store) => {
      store.locationsEx[bizId] = stored;
    });
  }
  res.json(stored);
});
