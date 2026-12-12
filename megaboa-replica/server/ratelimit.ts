import type { NextFunction, Request, Response } from "express";

/**
 * Sliding-window rate limiter for the auth endpoints — public-hosting
 * hardening against credential brute force and magic-link spam.
 *
 * - In-memory counters are correct here: the API is a single process (JSON
 *   file store), so there is no shared state to coordinate across workers.
 * - Client identity: behind Cloudflare (`npm run tunnel`) the real visitor IP
 *   arrives in the CF-Connecting-IP header; direct loopback use falls back to
 *   the socket address. X-Forwarded-For is deliberately NOT trusted — it is
 *   client-spoofable without a trusted proxy hop in front.
 * - Every attempt counts (success or failure), so spraying passwords across
 *   routes cannot dodge the budget: login, magic-link and verify share one
 *   bucket per client. Blocked responses carry Retry-After.
 *
 * Config is read at server boot: AUTH_RATE_LIMIT_MAX attempts (default 20)
 * per AUTH_RATE_LIMIT_WINDOW_MS window (default 15 minutes) per client.
 */

const counters = new Map<string, number[]>();

/** Client identity for rate-limit keys (see header-trust notes above). */
export function clientKey(req: Request): string {
  const cf = req.headers["cf-connecting-ip"];
  if (typeof cf === "string" && cf.trim()) return cf.trim();
  return req.socket.remoteAddress ?? "unknown";
}

/** Express middleware: next() within budget, 429 + Retry-After once exhausted. */
export function rateLimit(bucket: string, max: number, windowMs: number) {
  const cap = Math.max(1, Math.floor(max));
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = `${bucket}|${clientKey(req)}`;
    const stamps = (counters.get(key) ?? []).filter((t) => now - t < windowMs);
    if (stamps.length >= cap) {
      const waitSec = Math.max(1, Math.ceil((windowMs - (now - stamps[0])) / 1000));
      res.setHeader("Retry-After", String(waitSec));
      res.status(429).json({ error: `Too many attempts. Please wait ${waitSec} seconds and try again.` });
      return;
    }
    stamps.push(now);
    counters.set(key, stamps);
    // Opportunistic sweep so a long-lived process never accumulates dead keys.
    if (counters.size > 10_000) {
      for (const [k, v] of counters) if (v.every((t) => now - t >= windowMs)) counters.delete(k);
    }
    next();
  };
}
