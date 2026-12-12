import { Router } from "express";
import { commit, db, replaceStore } from "../store";
import { bearerToken, requireAuth, SESSION_TTL_MS } from "./auth";

/**
 * Backup routes — full-store export (GET, JSON attachment) and restore
 * (POST, replaces the whole store). A personal-use safety net: any
 * signed-in user can use it by default; set BACKUP_OWNER=a@b.c[,c@d.e]
 * to restrict export/restore to specific accounts when hosted publicly.
 * After a restore the caller's current session is re-issued so they are
 * not logged out by their own backup.
 */
export const backupRouter = Router();
backupRouter.use(requireAuth);

function allowed(email: string): boolean {
  const owners = (process.env.BACKUP_OWNER ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return owners.length === 0 || owners.includes(email);
}

backupRouter.get("/", (_req, res) => {
  const email = res.locals.email as string;
  if (!allowed(email)) return res.status(403).json({ error: "Backup access is restricted on this deployment." });
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader("Content-Disposition", `attachment; filename="megaboa-backup-${stamp}.json"`);
  res.json(db());
});

backupRouter.post("/restore", (req, res) => {
  const email = res.locals.email as string;
  if (!allowed(email)) return res.status(403).json({ error: "Backup access is restricted on this deployment." });

  // Accept either the raw store object or { store: {...} } (file input wrapper).
  const body = (req.body ?? {}) as Record<string, unknown>;
  const snapshot = (typeof body.store === "object" && body.store !== null ? body.store : body) as Record<string, unknown>;
  if (typeof snapshot !== "object" || Array.isArray(snapshot)) {
    return res.status(400).json({ error: "Backup must be a JSON object." });
  }
  if (!Array.isArray(snapshot.users) || !Array.isArray(snapshot.businesses) || typeof snapshot.reviews !== "object" || snapshot.reviews === null) {
    return res.status(400).json({ error: "Not a valid backup file — expected users, businesses and reviews." });
  }

  const token = bearerToken(req.headers.authorization);
  replaceStore(snapshot as Parameters<typeof replaceStore>[0]);
  // Keep the caller signed in even if the snapshot predates their session.
  commit((store) => {
    if (!store.sessions.some((s) => s.token === token)) {
      store.sessions.push({
        token,
        email,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      });
    }
  });
  res.json({ ok: true, users: db().users.length, businesses: db().businesses.length });
});
