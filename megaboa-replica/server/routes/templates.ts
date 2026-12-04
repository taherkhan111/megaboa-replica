import { Router } from "express";
import type { Template } from "../../src/types";
import { commit, db } from "../store";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId } from "./util";

/**
 * Message template routes — list / upsert / delete per business.
 * The demo business is seeded with the three original templates on first
 * boot; every other business starts empty.
 */

export const templatesRouter = Router();
templatesRouter.use(requireAuth);

function listFor(bizId: string): Template[] {
  return db().templates[bizId] ?? [];
}

function locate(email: string, id: string): { bizId: string; template: Template } | null {
  for (const biz of db().businesses) {
    if (biz.ownerId !== email) continue;
    const template = db().templates[biz.id]?.find((t) => t.id === id);
    if (template) return { bizId: biz.id, template };
  }
  return null;
}

templatesRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(listFor(bizId));
});

templatesRouter.post("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; template?: Template };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const template = body.template;
  if (!template?.id) return res.status(400).json({ error: "Template id is required." });
  commit((store) => {
    const list = (store.templates[bizId] ??= []);
    const idx = list.findIndex((t) => t.id === template.id);
    if (idx >= 0) list[idx] = template;
    else list.unshift(template);
  });
  res.json(listFor(bizId));
});

templatesRouter.delete("/:id", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Template not found." });
  commit((store) => {
    store.templates[found.bizId] = (store.templates[found.bizId] ?? []).filter((t) => t.id !== found.template.id);
  });
  res.json(listFor(found.bizId));
});
