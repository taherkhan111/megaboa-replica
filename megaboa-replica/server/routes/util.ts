import type { Request, Response } from "express";
import type { Business, Review } from "../../src/types";
import { db } from "../store";

/** Shared helpers for the route modules. */

/** The user's business with `bizId`, or null. */
export function ownedBusiness(email: string, bizId: string): Business | null {
  return db().businesses.find((b) => b.id === bizId && b.ownerId === email) ?? null;
}

/**
 * Validates `?businessId=` ownership for a list endpoint.
 * Responds 404 and returns null when the business is missing or not yours.
 */
export function requireBusinessId(email: string, req: Request, res: Response): string | null {
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  if (!ownedBusiness(email, bizId)) {
    res.status(404).json({ error: "Business not found." });
    return null;
  }
  return bizId;
}

/** URL/domain-safe slug of a business name (mirrors src/lib/scope.ts businessSlug). */
export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "my-business"
  );
}

/* ---------------- AI reply generation (Phase 1 + Phase 4 bulk reply) ---------------- */

const AI_REPLY_TEMPLATES = [
  (name: string, source: string, business: string) =>
    `Hi ${name}, thank you so much for taking the time to share your feedback on ${source}! We're thrilled you enjoyed your visit and can't wait to welcome you back soon. — The ${business} team`,
  (name: string, _source: string, business: string) =>
    `Thank you for your lovely review, ${name}! Comments like yours make our day. We hope to see you again at ${business} very soon! ☀️`,
  (name: string, source: string, _business: string) =>
    `We appreciate your honest feedback, ${name}. Thanks for letting us know via ${source} — we're already working on the points you raised and hope to exceed your expectations next time.`,
];

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return h;
}

/** Deterministic template reply for a review — used by /reviews/:id/ai-reply
 *  and by the SEO Agent's bulk-reply tick (Phase 4). */
export function generateAiReply(review: Review, business: string): string {
  const first = review.reviewerName.split(" ")[0] || "friend";
  const idx = Math.abs(hashCode(review.id)) % AI_REPLY_TEMPLATES.length;
  return AI_REPLY_TEMPLATES[idx](first, review.source, business);
}
