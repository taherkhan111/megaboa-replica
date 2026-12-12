import { randomUUID } from "node:crypto";
import { Router } from "express";
import { rateLimit } from "../ratelimit";
import { commit, db } from "../store";
import type { AuthEvent } from "../../src/types";

/**
 * Auth routes — password login, magic link, session validation, logout.
 * Sessions are bearer tokens persisted in the JSON store; any valid email +
 * (password ≥ 4 chars) signs in, mirroring the original mock semantics.
 *
 * Public hosting: set SIGNUP_ALLOWLIST="a@b.c, d@e.f" and only those
 * addresses may *create* an account (login, magic-link request and verify
 * all consult it before the first sign-in). Existing accounts keep working;
 * unset = open signup (local/dev default).
 *
 * All three attempt endpoints also share a per-client rate-limit bucket
 * (see ratelimit.ts): AUTH_RATE_LIMIT_MAX attempts per
 * AUTH_RATE_LIMIT_WINDOW_MS window, 429 + Retry-After beyond it.
 *
 * Sessions expire: SESSION_TTL_MS (default 7 days) after the last touch,
 * and every successful validation slides the expiry forward (at most one
 * write per TTL/168 — 1 hour for the default). Expired sessions are
 * purged lazily on first use and fail closed (a session record without a
 * valid expiresAt is treated as expired). Successful sign-ins, magic
 * links and sign-outs are appended to store.authEvents, surfaced in
 * Settings → History ("Account activity"); /logout-all revokes every
 * session for the account in one call.
 */

export const authRouter = Router();

function intEnv(name: string, fallback: number, min: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v >= min ? Math.floor(v) : fallback;
}

/** Effective auth budget (also reported in the startup posture log). */
export const AUTH_RATE = {
  max: intEnv("AUTH_RATE_LIMIT_MAX", 20, 1),
  windowMs: intEnv("AUTH_RATE_LIMIT_WINDOW_MS", 15 * 60 * 1000, 100),
};

/** One bucket for login + magic-link + verify: spraying across routes does not multiply the budget. */
const authAttempt = rateLimit("auth", AUTH_RATE.max, AUTH_RATE.windowMs);

/** Session lifetime (also reported in the startup posture log). */
export const SESSION_TTL_MS = intEnv("SESSION_TTL_MS", 7 * 24 * 60 * 60 * 1000, 1000);

/** Append one entry to the account-wide auth trail (Settings → History). */
function logAuthEvent(email: string, action: AuthEvent["action"], detail?: string): void {
  commit((store) => {
    store.authEvents.unshift({
      id: `ae_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      email,
      action,
      at: new Date().toISOString(),
      ...(detail ? { detail } : {}),
    });
    if (store.authEvents.length > 200) store.authEvents.length = 200;
  });
}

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
    // Opportunistically drop sessions that already expired while minting a new one.
    const now = Date.now();
    store.sessions = store.sessions.filter((s) => Date.parse(s.expiresAt) > now);
    store.sessions.push({
      token,
      email,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    });
  });
  return token;
}

authRouter.post("/login", authAttempt, (req, res) => {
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
  const token = issueSession(normalized);
  logAuthEvent(normalized, "login");
  res.json({ token, email: normalized });
});

authRouter.post("/magic-link", authAttempt, (req, res) => {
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
  logAuthEvent(normalized, "magic_link_requested");
  // In a real backend this is where the email with the link would go.
  res.json({ token });
});

authRouter.post("/verify", authAttempt, (req, res) => {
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
  const sessionToken = issueSession(normalized!);
  logAuthEvent(normalized!, "magic_link_login");
  res.json({ token: sessionToken, email: normalized });
});

authRouter.get("/session", (req, res) => {
  const email = sessionEmail(req.headers.authorization);
  if (!email) return res.status(401).json({ error: "Not signed in." });
  res.json({ email });
});

authRouter.post("/logout", (req, res) => {
  const token = bearerToken(req.headers.authorization);
  const session = db().sessions.find((s) => s.token === token);
  commit((store) => {
    store.sessions = store.sessions.filter((s) => s.token !== token);
  });
  if (session) logAuthEvent(session.email, "logout");
  res.json({ ok: true });
});

/** Sign out everywhere: revokes every session for the signed-in account. */
authRouter.post("/logout-all", requireAuth, (_req, res) => {
  const email = res.locals.email as string;
  let revoked = 0;
  commit((store) => {
    const keep = store.sessions.filter((s) => s.email !== email);
    revoked = store.sessions.length - keep.length;
    store.sessions = keep;
  });
  logAuthEvent(email, "logout_all", `${revoked} session(s) revoked`);
  res.json({ ok: true, revoked });
});

/** The signed-in account's auth trail (Settings → History → Account activity). */
authRouter.get("/events", requireAuth, (_req, res) => {
  const email = res.locals.email as string;
  res.json(db().authEvents.filter((e) => e.email === email).slice(0, 50));
});

/* ---------------- shared bearer helpers ---------------- */

export function bearerToken(header?: string): string {
  return header?.startsWith("Bearer ") ? header.slice(7) : "";
}

export function sessionEmail(header?: string): string | null {
  const token = bearerToken(header);
  const session = db().sessions.find((s) => s.token === token);
  if (!session) return null;

  const now = Date.now();
  const expires = Date.parse(session.expiresAt);
  // Fail closed: missing/garbage expiry (pre-hardening store) = expired.
  if (!Number.isFinite(expires) || now >= expires) {
    commit((store) => {
      store.sessions = store.sessions.filter((s) => s.token !== token);
    });
    return null;
  }

  // Sliding renewal: extend once the session has gone untouched for TTL/168
  // (1 hour at the 7-day default) — caps store writes at one per hour per
  // active session instead of one per request.
  const lastTouch = expires - SESSION_TTL_MS;
  if (now - lastTouch >= SESSION_TTL_MS / 168) {
    const nextExpiry = new Date(now + SESSION_TTL_MS).toISOString();
    commit((store) => {
      const live = store.sessions.find((s) => s.token === token);
      if (live) live.expiresAt = nextExpiry;
    });
  }
  return session.email;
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
