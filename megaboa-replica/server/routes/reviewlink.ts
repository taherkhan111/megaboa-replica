import { Router } from "express";
import type { ReviewLinkSettings } from "../../src/types";
import { commit, db } from "../store";
import { DEMO_BUSINESS_ID } from "../seed";
import { requireAuth } from "./auth";
import { ownedBusiness, slugify } from "./util";

/**
 * Review-link settings — GET returns the saved settings or the business's
 * default (the demo business keeps its original short URL; every other
 * business gets a slug of its own name), PUT persists them.
 */

export const reviewLinkRouter = Router();
reviewLinkRouter.use(requireAuth);

const BASE_LINK: ReviewLinkSettings = {
  shortUrl: "",
  ratingThreshold: 4,
  disableBranding: false,
  aiSuggestion: true,
  requireConsent: true,
};

function defaultFor(bizName: string, isDemo: boolean): ReviewLinkSettings {
  if (isDemo) return { ...BASE_LINK, shortUrl: "review.sunnycafe.co/r/brooklyn" };
  const slug = slugify(bizName);
  return { ...BASE_LINK, shortUrl: `review.${slug}.co/r/${slug}` };
}

reviewLinkRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  const saved = db().reviewLinks[biz.id];
  if (saved) return res.json(saved);
  res.json(defaultFor(biz.name, biz.id === DEMO_BUSINESS_ID));
});

reviewLinkRouter.put("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; settings?: ReviewLinkSettings };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const settings = body.settings;
  if (!settings?.shortUrl?.trim()) return res.status(400).json({ error: "shortUrl is required." });
  commit((store) => {
    store.reviewLinks[bizId] = settings;
  });
  res.json(settings);
});
