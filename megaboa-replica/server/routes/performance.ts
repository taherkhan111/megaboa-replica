import { Router } from "express";
import type { Business } from "../../src/types";
import {
  buildCompetitors,
  buildGooglePerformance,
  type PerformanceBusiness,
} from "../../src/lib/performanceData";
import { buildSentimentReport, DEMO_SENTIMENT } from "../../src/lib/sentimentData";
import { DEMO_BUSINESS_ID } from "../seed";
import { db } from "../store";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId } from "./util";

/**
 * Performance dashboard (final family) —
 *   GET /performance/competitors   competitor scatter + Review Score ranking
 *   GET /performance/google        last-30-days Google Performance report
 *   GET /performance/sentiment     AI sentiment report for the business
 * Stateless, computed from src/lib/{performanceData,sentimentData}.ts like
 * Phase 3's rank endpoints: the demo business gets its captured Brooklyn
 * café market, report numbers and Sunny Café sentiment report; every other
 * business gets a market/report derived from its own id/category/city and
 * reviews (never shared across businesses).
 * Mounted at /api — register AFTER the specific prefixes in index.ts.
 */

export const performanceRouter = Router();
performanceRouter.use(requireAuth);

function toCtx(biz: Business): PerformanceBusiness {
  return {
    id: biz.id,
    name: biz.name,
    category: biz.category,
    locations: biz.locations ?? [],
    demo: biz.id === DEMO_BUSINESS_ID,
  };
}

performanceRouter.get("/performance/competitors", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  res.json(buildCompetitors(toCtx(biz)));
});

performanceRouter.get("/performance/google", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  res.json(buildGooglePerformance(toCtx(biz)));
});

performanceRouter.get("/performance/sentiment", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  res.json(
    bizId === DEMO_BUSINESS_ID
      ? DEMO_SENTIMENT
      : buildSentimentReport(db().reviews[bizId] ?? []),
  );
});
