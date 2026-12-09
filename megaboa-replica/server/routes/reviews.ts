import { Router } from "express";
import type { Review, ReviewSource } from "../../src/types";
import { commit, db } from "../store";
import { requireAuth } from "./auth";
import { generateAiReply, ownedBusiness } from "./util";

/**
 * Review routes — read + reply / visibility mutations for the signed-in
 * user's businesses, plus manual creation and CSV import (the only ways
 * real reviews enter a fresh business — nothing is ever seeded).
 * Mutations return the full list for the review's business so the client
 * can drop it straight into the query cache.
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

/** PATCH /api/reviews/:id — edit a review's content (name/source/rating/date/text). */
reviewsRouter.patch("/:id", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Review not found." });
  const patch = (req.body ?? {}) as Partial<Review>;
  if ("reviewerName" in patch && !patch.reviewerName?.trim()) {
    return res.status(400).json({ error: "Reviewer name is required." });
  }
  if ("text" in patch && !patch.text?.trim()) {
    return res.status(400).json({ error: "Review text is required." });
  }
  if ("source" in patch && !normalizeSource(patch.source)) {
    return res.status(400).json({ error: "Source must be Google, Facebook or Private Feedback." });
  }
  if ("rating" in patch) {
    const rating = Number(patch.rating);
    if (!Number.isFinite(rating) || rating < 1) return res.status(400).json({ error: "Rating is required." });
  }
  commit(() => {
    const r = found.review;
    if (patch.reviewerName != null) r.reviewerName = patch.reviewerName.trim();
    if (patch.source != null) r.source = normalizeSource(patch.source)!;
    if (patch.rating != null) {
      const max = r.maxRating;
      r.rating = Math.min(Math.round(Number(patch.rating)), max);
    }
    if (patch.text != null) r.text = patch.text.trim();
    if (patch.date != null) r.date = parseDate(patch.date);
  });
  res.json(listFor(found.bizId));
});

/** DELETE /api/reviews/:id — remove a review entirely (bad import, wrong business, etc.). */
reviewsRouter.delete("/:id", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Review not found." });
  commit((store) => {
    const list = store.reviews[found.bizId] ?? [];
    const idx = list.findIndex((r) => r.id === found.review.id);
    if (idx >= 0) list.splice(idx, 1);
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

/* ---------------- manual creation + CSV import ---------------- */

/** Maps a free-form source string to the three canonical sources (null = unrecognized). */
function normalizeSource(raw: unknown): ReviewSource | null {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s || s.includes("google")) return "Google";
  if (s.includes("facebook")) return "Facebook";
  if (s.includes("private")) return "Private Feedback";
  return null;
}

/** ISO date for a parseable input, otherwise now. */
function parseDate(raw: unknown): string {
  const s = String(raw ?? "").trim();
  if (s) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

interface ReviewCells {
  name: string;
  source: string;
  rating: string;
  date: string;
  text: string;
  maxRating: string;
}

/** Builds a review from raw cells; null when required fields are missing/invalid. */
function buildReview(c: ReviewCells): Review | null {
  const name = c.name.trim();
  const text = c.text.trim();
  const source = normalizeSource(c.source);
  const rating = Number(c.rating);
  if (!name || !text || !source || !Number.isFinite(rating) || rating < 1) return null;
  const maxRating: 5 | 10 = c.maxRating.trim() === "10" ? 10 : 5;
  return {
    id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    reviewerName: name,
    source,
    rating: Math.min(Math.round(rating), maxRating),
    maxRating,
    text,
    date: parseDate(c.date),
    replied: false,
    hiddenFromWidgets: false,
  };
}

/** RFC-4180-ish CSV parser (quoted cells, "" escapes) — review text often contains commas. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** POST /api/reviews — add a single review manually. */
reviewsRouter.post("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; review?: Partial<Review> };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const r = body.review ?? {};
  if (!r.reviewerName?.trim()) return res.status(400).json({ error: "Reviewer name is required." });
  if (!r.text?.trim()) return res.status(400).json({ error: "Review text is required." });
  if (!normalizeSource(r.source)) {
    return res.status(400).json({ error: "Source must be Google, Facebook or Private Feedback." });
  }
  const rating = Number(r.rating);
  if (!Number.isFinite(rating) || rating < 1) return res.status(400).json({ error: "Rating is required." });
  const maxRating: 5 | 10 = r.maxRating === 10 ? 10 : 5;
  const review: Review = {
    id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    reviewerName: r.reviewerName.trim(),
    source: normalizeSource(r.source)!,
    rating: Math.min(Math.round(rating), maxRating),
    maxRating,
    text: r.text.trim(),
    date: parseDate(r.date),
    replied: Boolean(r.reply?.trim()),
    reply: r.reply?.trim() || undefined,
    hiddenFromWidgets: false,
    employee: r.employee?.trim() || undefined,
  };
  commit((store) => {
    (store.reviews[bizId] ??= []).unshift(review);
  });
  res.status(201).json(listFor(bizId));
});

/**
 * POST /api/reviews/import — CSV import with header
 * Reviewer Name,Source,Rating,Date,Text (Source/Date optional; Max Rating
 * optional for 10-point scales). Returns { list, imported, skipped }.
 */
reviewsRouter.post("/import", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; csv?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const csv = typeof body.csv === "string" ? body.csv : "";

  const rows = parseCsv(csv).filter((r) => r.some((c) => c.trim()));
  if (rows.length < 2) {
    return res.status(400).json({ error: "CSV must contain a header row and at least one review." });
  }
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iName = col("reviewer name", "reviewer", "name");
  const iSource = col("source", "platform");
  const iRating = col("rating", "stars", "rating out of 5");
  const iDate = col("date", "review date");
  const iText = col("text", "review", "comment", "body");
  const iMax = col("max rating", "rating out of 10");
  if (iName < 0 || iRating < 0 || iText < 0) {
    return res.status(400).json({ error: 'CSV must include "Reviewer Name", "Rating" and "Text" columns.' });
  }

  const added: Review[] = [];
  let skipped = 0;
  for (const row of rows.slice(1)) {
    const cell = (i: number) => (i >= 0 ? row[i] ?? "" : "");
    const review = buildReview({
      name: cell(iName),
      source: cell(iSource),
      rating: cell(iRating),
      date: cell(iDate),
      text: cell(iText),
      maxRating: cell(iMax),
    });
    if (review) added.push(review);
    else skipped++;
  }
  if (added.length === 0) return res.status(400).json({ error: "No valid reviews found in the CSV." });

  commit((store) => {
    const list = (store.reviews[bizId] ??= []);
    for (const review of added) list.unshift(review);
  });
  res.json({ list: listFor(bizId), imported: added.length, skipped });
});

/* ---------------- AI reply generation ---------------- */

reviewsRouter.post("/:id/ai-reply", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Review not found." });
  const business = db().businesses.find((b) => b.id === found.bizId);
  res.json({ reply: generateAiReply(found.review, business?.name ?? "My Business") });
});
