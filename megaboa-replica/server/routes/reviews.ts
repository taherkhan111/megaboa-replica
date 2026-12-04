import { Router } from "express";
import type { Review } from "../../src/types";
import { commit, db } from "../store";
import { requireAuth } from "./auth";
import { generateAiReply } from "./util";

/**
 * Review routes — read + reply / visibility mutations for the signed-in
 * user's businesses. Mutations return the full list for the review's
 * business so the client can drop it straight into the query cache.
 */

export const reviewsRouter = Router();
reviewsRouter.use(requireAuth);

/** The review plus the business it belongs to, if owned by this user. */
function locate(email: string, id: string): { bizId: string; review: Review } | null {
  for (const biz of db().businesses) {
    if (biz.ownerId !== email) continue;
    const review = db().reviews[biz.id]?.find((r) => r.id === id);
    if (review) return { bizId: biz.id, review };
  }
  return null;
}

function listFor(bizId: string): Review[] {
  return db().reviews[bizId] ?? [];
}

reviewsRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  const biz = db().businesses.find((b) => b.id === bizId && b.ownerId === email);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  res.json(listFor(biz.id));
});

reviewsRouter.put("/:id", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Review not found." });
  const { reply } = (req.body ?? {}) as { reply?: string };
  if (!reply?.trim()) return res.status(400).json({ error: "Reply text is required." });
  commit(() => {
    found.review.reply = reply;
    found.review.replied = true;
  });
  res.json(listFor(found.bizId));
});

reviewsRouter.delete("/:id/reply", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Review not found." });
  commit(() => {
    found.review.reply = undefined;
    found.review.replied = false;
  });
  res.json(listFor(found.bizId));
});

reviewsRouter.post("/:id/toggle-visibility", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Review not found." });
  commit(() => {
    found.review.hiddenFromWidgets = !found.review.hiddenFromWidgets;
  });
  res.json(listFor(found.bizId));
});

/* ---------------- AI reply generation ---------------- */

reviewsRouter.post("/:id/ai-reply", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Review not found." });
  const business = db().businesses.find((b) => b.id === found.bizId);
  res.json({ reply: generateAiReply(found.review, business?.name ?? "My Business") });
});
