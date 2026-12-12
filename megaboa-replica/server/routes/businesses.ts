import { Router } from "express";
import type { Business } from "../../src/types";
import { commit, db } from "../store";
import { requireAuth } from "./auth";

/** Business routes — list / create / patch, scoped to the signed-in user. */

export const businessesRouter = Router();
businessesRouter.use(requireAuth);

businessesRouter.get("/", (_req, res) => {
  const email = res.locals.email as string;
  const list: Business[] = db()
    .businesses.filter((b) => b.ownerId === email)
    .map(({ ownerId: _ownerId, ...biz }) => biz);
  res.json(list);
});

businessesRouter.post("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as Partial<Business>;
  if (!body.name?.trim()) return res.status(400).json({ error: "Business name is required." });
  const business: Business & { ownerId: string } = {
    id: `biz_${Date.now()}`,
    ownerId: email,
    name: body.name.trim(),
    category: body.category?.trim() || "Local Business",
    googleAccount: body.googleAccount?.trim() || "",
    locations: Array.isArray(body.locations) ? body.locations : [],
  };
  commit((store) => store.businesses.push(business));
  const { ownerId: _ownerId, ...publicBiz } = business;
  res.status(201).json(publicBiz);
});

businessesRouter.patch("/:id", (req, res) => {
  const email = res.locals.email as string;
  const target = db().businesses.find((b) => b.id === req.params.id && b.ownerId === email);
  if (!target) return res.status(404).json({ error: "Business not found." });
  const patch = (req.body ?? {}) as Partial<Business>;
  commit(() => {
    if (patch.name !== undefined) target.name = patch.name;
    if (patch.category !== undefined) target.category = patch.category;
    if (patch.googleAccount !== undefined) target.googleAccount = patch.googleAccount;
    if (patch.locations !== undefined) target.locations = patch.locations;
  });
  const { ownerId: _ownerId, ...publicBiz } = target;
  res.json(publicBiz);
});
