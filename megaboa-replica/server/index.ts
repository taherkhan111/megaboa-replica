import express from "express";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { startBackups } from "./backups";
import { authRouter, AUTH_RATE, SESSION_TTL_MS } from "./routes/auth";
import { agentsRouter } from "./routes/agents";
import { backupRouter } from "./routes/backup";
import { settingsRouter } from "./routes/settings";
import { businessesRouter } from "./routes/businesses";
import { campaignsRouter, quickRequestsRouter } from "./routes/campaigns";
import { contactsRouter } from "./routes/contacts";
import { employeesRouter } from "./routes/employees";
import { optinRouter } from "./routes/optin";
import { performanceRouter } from "./routes/performance";
import { reviewLinkRouter } from "./routes/reviewlink";
import { reviewsRouter } from "./routes/reviews";
import { templatesRouter } from "./routes/templates";
import { visibilityRouter } from "./routes/visibility";
import { widgetsRouter } from "./routes/widgets";
import { seedEngagement, seedIfEmpty } from "./seed";

/**
 * Megaboa replica API — Phase 1 (auth · businesses · reviews),
 * Phase 2 (contacts · templates · campaigns · quick requests · review link),
 * Phase 2B (employees · widget settings · opt-in settings),
 * Phase 3 (rank analysis · AI ranking · GBP · website · social posts),
 * Phase 4 (agents · bulk reply · chat planner), Phase 5 (limits ·
 * billing · account · team · notifications · history · integrations ·
 * location extras) and the Performance dashboard (competitor scatter ·
 * Google performance report).
 * Runs on :5174; the Vite dev server proxies /api here.
 */

const PORT = Number(process.env.PORT ?? 5174);
// Loopback by default (local dev + tunnel: the port is never exposed directly).
// Containers/reverse proxies must opt in: HOST=0.0.0.0 (set by fly.toml).
const HOST = process.env.HOST ?? "127.0.0.1";

const app = express();
app.use(express.json({ limit: "10mb" })); // CSV imports + whole-store restore can be sizable
// Authenticated JSON must never be cached — a stale/304 API response once
// reached the client as an empty body and crashed the app.
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/backup", backupRouter);
app.use("/api/businesses", businessesRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/contacts", contactsRouter);
app.use("/api/templates", templatesRouter);
app.use("/api/campaigns", campaignsRouter);
app.use("/api/quick-requests", quickRequestsRouter);
app.use("/api/review-link", reviewLinkRouter);
app.use("/api/employees", employeesRouter);
app.use("/api/widgets", widgetsRouter);
app.use("/api/optin", optinRouter);
// Phase 5 (limits, usage, billing, account, team, notifications, history,
// integrations, locations-ex) shares bare /api with Phase 4 (agent-settings,
// topics, articles, activities, library, bulk-reply, conversations, chat),
// Phase 3 (rank-analysis, ai-ranking, gbp, website, social-posts) and the
// Performance dashboard (performance/competitors, performance/google) —
// keep all four AFTER the specific prefixes above so those win first.
app.use("/api", settingsRouter);
app.use("/api", performanceRouter);
app.use("/api", agentsRouter);
app.use("/api", visibilityRouter);

// JSON error handler — any thrown Error becomes { error: message }.
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("[api]", err);
  res.status(500).json({ error: err.message || "Internal server error." });
});

// Production mode (npm start): serve the built SPA from dist/ with an
// index.html fallback for client routes. Unknown /api paths stay JSON.
const DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
if (process.env.NODE_ENV === "production" && existsSync(DIST)) {
  app.use(express.static(DIST));
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    if (req.path.startsWith("/api")) return res.status(404).json({ error: "Not found." });
    res.sendFile(join(DIST, "index.html"));
  });
  console.log(`[api] serving ${DIST}`);
}

seedIfEmpty();
seedEngagement();
startBackups();

app.listen(PORT, HOST, () => {
  console.log(`[api] listening on http://${HOST}:${PORT}`);
  // Default bind is loopback-only: reach it from outside via a tunnel/reverse
  // proxy (npm run tunnel), never by exposing the port directly. HOST=0.0.0.0
  // is for container platforms (Fly.io) where the platform fronts the port.
  const allow = (process.env.SIGNUP_ALLOWLIST ?? "").split(",").filter((s) => s.trim());
  console.log(
    allow.length > 0
      ? `[api] signup restricted to ${allow.length} allowlisted address(es) (SIGNUP_ALLOWLIST)`
      : "[api] signup open — set SIGNUP_ALLOWLIST=a@b.c to restrict who can create accounts",
  );
  const owners = (process.env.BACKUP_OWNER ?? "").split(",").filter((s) => s.trim());
  if (owners.length > 0) console.log(`[api] backup export/restore restricted to ${owners.length} owner(s) (BACKUP_OWNER)`);
  const win = AUTH_RATE.windowMs >= 60_000 ? `${AUTH_RATE.windowMs / 60_000} min` : `${AUTH_RATE.windowMs} ms`;
  console.log(`[api] auth rate limit: ${AUTH_RATE.max} attempts / ${win} per client (AUTH_RATE_LIMIT_MAX, AUTH_RATE_LIMIT_WINDOW_MS)`);
  const ttl = SESSION_TTL_MS >= 86_400_000 ? `${SESSION_TTL_MS / 86_400_000} days` : `${Math.round(SESSION_TTL_MS / 60_000)} min`;
  console.log(`[api] session expiry: ${ttl} idle, sliding renewal (SESSION_TTL_MS)`);
});
