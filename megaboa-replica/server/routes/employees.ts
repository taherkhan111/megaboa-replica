import { Router } from "express";
import type { Employee } from "../../src/types";
import { commit, db } from "../store";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId } from "./util";

/**
 * Employee routes — list / upsert / delete, scoped to the signed-in user's
 * businesses. Mutations return the full list for the business. Seeded only
 * for the canonical demo business; every other business starts empty.
 */

export const employeesRouter = Router();
employeesRouter.use(requireAuth);

function listFor(bizId: string): Employee[] {
  return db().employees[bizId] ?? [];
}

/** The employee's business, if it belongs to one of this user's businesses. */
function locate(email: string, id: string): string | null {
  for (const biz of db().businesses) {
    if (biz.ownerId !== email) continue;
    if (db().employees[biz.id]?.some((e) => e.id === id)) return biz.id;
  }
  return null;
}

employeesRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(listFor(bizId));
});

employeesRouter.post("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; employee?: Employee };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const employee = body.employee;
  if (!employee?.id) return res.status(400).json({ error: "Employee id is required." });
  commit((store) => {
    const list = (store.employees[bizId] ??= []);
    const idx = list.findIndex((e) => e.id === employee.id);
    if (idx >= 0) list[idx] = employee;
    else list.push(employee);
  });
  res.json(listFor(bizId));
});

employeesRouter.delete("/:id", (req, res) => {
  const email = res.locals.email as string;
  const bizId = locate(email, req.params.id);
  if (!bizId) return res.status(404).json({ error: "Employee not found." });
  commit((store) => {
    store.employees[bizId] = (store.employees[bizId] ?? []).filter((e) => e.id !== req.params.id);
  });
  res.json(listFor(bizId));
});
