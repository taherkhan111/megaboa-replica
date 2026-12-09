import { randomUUID } from "node:crypto";
import { Router } from "express";
import { commit, db } from "../store";

/**
 * Auth routes — password login, magic link, session validation, logout.
 * Sessions are bearer tokens persisted in the JSON store; any valid email +
 * (password ≥ 4 chars) signs in, mirroring the original mock semantics.
 *
 * Public hosting: set SIGNUP_ALLOWLIST="a@b.c, d@e.f" and only those
 * addresses may *create* an account (login, magic-link request and verify
 * all consult it before the first sign-in). Existing accounts keep working;
 * unset = open signup (local/dev default).
 */

export const authRouter = Router();

const INVITE_ONLY = "Invite-only deployment: that email address is not on the allowlist.";

/** True when `email` may create an account (open mode, allowlisted, or already a user). */
function canCreateAccount(email: string): boolean {
  const allow = (process.env.SIGNUP_ALLOWLIST ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (allow.length === 0) return true; // open signup
  if (db().users.some((u) => u.email === email)) return true; // existing accounts keep working
  return allow.includes(email);
}

function issueSession(email: string): string {
  const token = randomUUID();
  commit((store) => {
    store.sessions.push({ token, email, createdAt: new Date().toISOString() });
  });
  return token;
}

authRouter.post("/login", (req, res) => {
  const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
  if (!email || !email.includes("@")) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (!password || password.length < 4) {
    return res.status(401).json({ error: "Invalid credentials. Please try again." });
  }
  const normalized = email.trim().toLowerCase();
  if (!canCreateAccount(normalized)) {
    return res.status(403).json({ error: INVITE_ONLY });
  }
  if (!db().users.some((u) => u.email === normalized)) {
    commit((store) => {
      store.users.push({ email: normalized, createdAt: new Date().toISOString() });
    });
  }
  res.json({ token: issueSession(normalized), email: normalized });
});

authRouter.post("/magic-link", (req, res) => {
  const { email } = (req.body ?? {}) as { email?: string };
  if (!email || !email.includes("@")) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  const normalized = email.trim().toLowerCase();
  if (!canCreateAccount(normalized)) {
    return res.status(403).json({ error: INVITE_ONLY });
  }
  const token = randomUUID();
  commit((store) => {
    store.magicLinks.push({ token, email: normalized, createdAt: new Date().toISOString() });
  });
  // In a real backend this is where the email with the link would go.
  res.json({ token });
});

authRouter.post("/verify", (req, res) => {
  const { email, token } = (req.body ?? {}) as { email?: string; token?: string };
  const normalized = email?.trim().toLowerCase();
  if (normalized && !canCreateAccount(normalized)) {
    return res.status(403).json({ error: INVITE_ONLY });
  }
  const link = db().magicLinks.find((m) => m.token === token && m.email === normalized);
  if (!link) return res.status(401).json({ error: "This magic link is invalid or has expired." });
  commit((store) => {
    store.magicLinks = store.magicLinks.filter((m) => m.token !== token);
    if (!store.users.some((u) => u.email === normalized)) {
      store.users.push({ email: normalized!, createdAt: new Date().toISOString() });
    }
  });
  res.json({ token: issueSession(normalized!), email: normalized });
});

authRouter.get("/session", (req, res) => {
  const email = sessionEmail(req.headers.authorization);
  if (!email) return res.status(401).json({ error: "Not signed in." });
  res.json({ email });
});

authRouter.post("/logout", (req, res) => {
  const token = bearerToken(req.headers.authorization);
  commit((store) => {
    store.sessions = store.sessions.filter((s) => s.token !== token);
  });
  res.json({ ok: true });
});

/* ---------------- shared bearer helpers ---------------- */

export function bearerToken(header?: string): string {
  return header?.startsWith("Bearer ") ? header.slice(7) : "";
}

export function sessionEmail(header?: string): string | null {
  const token = bearerToken(header);
  const session = db().sessions.find((s) => s.token === token);
  return session?.email ?? null;
}

/** Express guard: 401 without a valid bearer session, else records the email in res.locals. */
export function requireAuth(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction): void {
  const email = sessionEmail(req.headers.authorization);
  if (!email) {
    res.status(401).json({ error: "Not signed in." });
    return;
  }
  res.locals.email = email;
  next();
}
