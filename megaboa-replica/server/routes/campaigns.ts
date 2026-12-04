import { Router } from "express";
import type { Campaign, QuickRequest } from "../../src/types";
import { commit, db } from "../store";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId } from "./util";

/**
 * Campaign + quick-request routes. Neither is ever seeded — campaigns are
 * created from the UI and quick requests only appear after you send one
 * (so they never reference demo contacts).
 */

export const campaignsRouter = Router();
campaignsRouter.use(requireAuth);

export const quickRequestsRouter = Router();
quickRequestsRouter.use(requireAuth);

/* ---------------- campaigns ---------------- */

function campaignList(bizId: string): Campaign[] {
  return db().campaigns[bizId] ?? [];
}

campaignsRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(campaignList(bizId));
});

campaignsRouter.post("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; campaign?: Campaign };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const campaign = body.campaign;
  if (!campaign?.id) return res.status(400).json({ error: "Campaign id is required." });
  commit((store) => {
    const list = (store.campaigns[bizId] ??= []);
    list.unshift(campaign);
  });
  res.json(campaignList(bizId));
});

campaignsRouter.delete("/:id", (req, res) => {
  const email = res.locals.email as string;
  // Locate across the user's businesses (mirrors contacts/templates delete).
  const biz = db().businesses.find(
    (b) => b.ownerId === email && (db().campaigns[b.id] ?? []).some((c) => c.id === req.params.id),
  );
  if (!biz) return res.status(404).json({ error: "Campaign not found." });
  commit((store) => {
    store.campaigns[biz.id] = (store.campaigns[biz.id] ?? []).filter((c) => c.id !== req.params.id);
  });
  res.json(campaignList(biz.id));
});

/* ---------------- quick requests ---------------- */

function quickList(bizId: string): QuickRequest[] {
  return db().quickRequests[bizId] ?? [];
}

quickRequestsRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(quickList(bizId));
});

quickRequestsRouter.post("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; request?: QuickRequest };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const request = body.request;
  if (!request?.id) return res.status(400).json({ error: "Request id is required." });
  commit((store) => {
    const list = (store.quickRequests[bizId] ??= []);
    list.unshift(request);
  });
  res.json(quickList(bizId));
});
