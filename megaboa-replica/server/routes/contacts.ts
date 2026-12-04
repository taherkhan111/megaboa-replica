import { Router } from "express";
import type { Contact } from "../../src/types";
import { commit, db } from "../store";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId } from "./util";

/**
 * Contact book routes — list / upsert / delete / CSV import, scoped to the
 * signed-in user's businesses. Mutations return the full list for the
 * business so the client can drop it straight into the query cache.
 * Contacts are NEVER seeded — the book starts empty until you import.
 */

export const contactsRouter = Router();
contactsRouter.use(requireAuth);

function listFor(bizId: string): Contact[] {
  return db().contacts[bizId] ?? [];
}

/** The contact plus its business id, if it belongs to one of this user's businesses. */
function locate(email: string, id: string): { bizId: string; contact: Contact } | null {
  for (const biz of db().businesses) {
    if (biz.ownerId !== email) continue;
    const contact = db().contacts[biz.id]?.find((c) => c.id === id);
    if (contact) return { bizId: biz.id, contact };
  }
  return null;
}

contactsRouter.get("/", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(listFor(bizId));
});

contactsRouter.post("/", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; contact?: Contact };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const contact = body.contact;
  if (!contact?.id) return res.status(400).json({ error: "Contact id is required." });
  commit((store) => {
    const list = (store.contacts[bizId] ??= []);
    const idx = list.findIndex((c) => c.id === contact.id);
    if (idx >= 0) list[idx] = contact;
    else list.unshift(contact);
  });
  res.json(listFor(bizId));
});

contactsRouter.delete("/:id", (req, res) => {
  const email = res.locals.email as string;
  const found = locate(email, req.params.id);
  if (!found) return res.status(404).json({ error: "Contact not found." });
  commit((store) => {
    store.contacts[found.bizId] = (store.contacts[found.bizId] ?? []).filter((c) => c.id !== found.contact.id);
  });
  res.json(listFor(found.bizId));
});

/* ---------------- CSV import ---------------- */

/**
 * Parses CSV with header: First Name,Last Name,Phone,Email,Service Date,Service Time,Tag
 * Rows without a name/email/phone are skipped. Returns the updated list.
 */
contactsRouter.post("/import", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; csv?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const csv = typeof body.csv === "string" ? body.csv : "";

  const rows = csv
    .split(/\r?\n/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (rows.length < 2) {
    return res.status(400).json({ error: "CSV must contain a header row and at least one contact." });
  }

  const header = rows[0].split(",").map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => header.findIndex((h) => names.includes(h));
  const iFirst = col("first name", "firstname", "first");
  const iLast = col("last name", "lastname", "last");
  const iPhone = col("phone", "phone number");
  const iEmail = col("email");
  const iTag = col("tag", "tags");
  const iService = col("service date");

  let imported = 0;
  let skipped = 0;
  const added: Contact[] = [];
  for (const row of rows.slice(1)) {
    const cells = row.split(",").map((c) => c.trim());
    const firstName = iFirst >= 0 ? cells[iFirst] : "";
    const emailCell = iEmail >= 0 ? cells[iEmail] : "";
    const phone = iPhone >= 0 ? cells[iPhone] : "";
    if (!firstName && !emailCell && !phone) {
      skipped++;
      continue;
    }
    added.push({
      id: `c_${Date.now()}_${imported}`,
      firstName: firstName || "Unknown",
      lastName: iLast >= 0 ? cells[iLast] ?? "" : "",
      email: emailCell,
      phone,
      addedAt: new Date().toISOString().slice(0, 10),
      tags: iTag >= 0 && cells[iTag] ? [cells[iTag]] : [],
      serviceDate: iService >= 0 ? cells[iService] || undefined : undefined,
    });
    imported++;
  }

  commit((store) => {
    const list = (store.contacts[bizId] ??= []);
    // Same ordering as the old client import: each new row goes to the front.
    for (const contact of added) list.unshift(contact);
  });
  res.json({ list: listFor(bizId), imported, skipped });
});
