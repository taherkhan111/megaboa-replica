import { Router } from "express";
import type { Contact, OptInSettings } from "../../src/types";
import { commit, db } from "../store";
import { DEMO_BUSINESS_ID } from "../seed";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId, slugify } from "./util";

/**
 * Opt-in page settings — GET returns the saved settings or the business's
 * default (the demo business keeps its original copy; every other business
 * gets neutral text + its own slug URL), PUT persists them.
 * POST /submit mirrors the public form: creates the Newsletter contact and
 * records the submission in one round trip.
 */

export const optinRouter = Router();
optinRouter.use(requireAuth);

const DEFAULT_OPTIN: OptInSettings = {
  shortUrl: "sunnycafe.co/join",
  title: "Join Our Newsletter!",
  subtitle: "Get 10% off your next visit plus seasonal menu news — no spam, ever.",
  buttonText: "Join the list",
  thankYouText: "You're on the list! Check your inbox for your welcome discount. ☕",
  requirePhone: true,
  requireEmail: true,
  disableBranding: false,
  redirectReviewLink: false,
};

/** Demo business keeps its original copy; new businesses get neutral text + their own URL. */
function defaultFor(bizName: string, isDemo: boolean): OptInSettings {
  if (isDemo) return DEFAULT_OPTIN;
  const slug = slugify(bizName);
  return {
    ...DEFAULT_OPTIN,
    shortUrl: `${slug}.co/join`,
    subtitle: "Get 10% off your next visit plus news and offers — no spam, ever.",
    thankYouText: "You're on the list! Check your inbox for your welcome discount.",
  };
}

function settingsFor(bizId: string, bizName: string): OptInSettings {
  return db().optin[bizId] ?? defaultFor(bizName, bizId === DEMO_BUSINESS_ID);
}

optinRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  const biz = ownedBusiness(email, bizId)!;
  res.json(settingsFor(bizId, biz.name));
});

optinRouter.put("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; settings?: OptInSettings };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const settings = body.settings;
  if (!settings?.shortUrl?.trim()) return res.status(400).json({ error: "shortUrl is required." });
  commit((store) => {
    store.optin[bizId] = settings;
  });
  res.json(settings);
});

/* ---------------- public form submission ---------------- */

optinRouter.post("/submit", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as {
    businessId?: string;
    data?: { firstName?: string; lastName?: string; email?: string; phone?: string };
  };
  const bizId = body.businessId ?? "";
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  const data = body.data ?? {};

  const contact: Contact = {
    id: `c_${Date.now()}`,
    firstName: data.firstName || "Subscriber",
    lastName: data.lastName ?? "",
    email: data.email ?? "",
    phone: data.phone ?? "",
    addedAt: new Date().toISOString().slice(0, 10),
    tags: ["Newsletter"],
  };
  const at = new Date().toISOString();
  commit((store) => {
    (store.contacts[bizId] ??= []).unshift(contact);
    (store.optinSubmissions[bizId] ??= []).unshift({ id: contact.id, at });
  });

  const settings = settingsFor(bizId, biz.name);
  res.json({ contact, redirectReviewLink: settings.redirectReviewLink });
});
