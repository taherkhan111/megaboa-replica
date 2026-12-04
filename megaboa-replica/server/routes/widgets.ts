import { Router } from "express";
import type { WidgetSettings } from "../../src/types";
import { commit, db } from "../store";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId } from "./util";

/**
 * Widget settings — GET returns the saved settings or the neutral default
 * (the same for every business), PUT persists them.
 */

export const widgetsRouter = Router();
widgetsRouter.use(requireAuth);

const DEFAULT_WIDGET: WidgetSettings = {
  type: "carousel",
  sources: ["Google", "Facebook"],
  minRating: 4,
  reviewType: "Public",
  showLeaveReview: true,
  disableBranding: false,
};

widgetsRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(db().widget[bizId] ?? DEFAULT_WIDGET);
});

widgetsRouter.put("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; settings?: WidgetSettings };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const settings = body.settings;
  if (!settings?.type) return res.status(400).json({ error: "settings are required." });
  commit((store) => {
    store.widget[bizId] = settings;
  });
  res.json(settings);
});
