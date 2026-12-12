import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
import { buildSentimentReport, DEMO_SENTIMENT } from "../../src/lib/sentimentData";
import type { Review } from "../../src/types";

/**
 * API test suite — boots the Express server against a throwaway store
 * (STORE_PATH) and exercises every endpoint family: auth, businesses,
 * reviews, engagement (contacts/templates/campaigns/quick requests/review
 * link), people (employees/widget/opt-in), visibility, agents, settings and
 * the performance dashboard. The canonical server/data/store.json is never
 * touched.
 *
 * Run: npm test   (node --import tsx --test server/test/api.test.ts)
 */

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PORT = 5199;
const BASE = `http://127.0.0.1:${PORT}/api`;
const tsxCli = join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");

const DEMO = "biz_1795009498853";

let child: ChildProcess | null = null;
let tmpDir = "";
let token = "";
let stderrBuf = "";
/** The isolated business created by the businesses block, reused below. */
let qaBiz = "";

interface Res {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

async function api(path: string, opts: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<Res> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.auth !== false) headers.authorization = `Bearer ${token}`;
  const r = await fetch(`${BASE}${path}`, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  let body = null;
  try {
    body = await r.json();
  } catch {
    /* non-JSON body */
  }
  return { status: r.status, body };
}

const q = (bizId: string) => `?businessId=${encodeURIComponent(bizId)}`;

before(async () => {
  tmpDir = mkdtempSync(join(tmpdir(), "megaboa-test-"));
  child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(PORT),
      STORE_PATH: join(tmpDir, "store.json"),
      NODE_ENV: "test",
      // The suite logs in as demo@megaboa.com, so boot the test server
      // with the opt-in demo seed (SEED_DEMO=1).
      SEED_DEMO: "1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stderr?.on("data", (d) => {
    stderrBuf += d.toString();
  });

  let up = false;
  for (let i = 0; i < 60 && !up; i++) {
    try {
      up = (await fetch(`${BASE}/health`)).ok;
    } catch {
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  if (!up) throw new Error(`test server did not start:\n${stderrBuf}`);

  const login = await api("/auth/login", {
    method: "POST",
    body: { email: "demo@megaboa.com", password: "demo1234" },
    auth: false,
  });
  assert.equal(login.status, 200);
  token = login.body.token as string;
});

after(() => {
  // Surface any server-side stack (Express logs 500s to stderr) — it is
  // otherwise swallowed and a failing assertion only shows "500 !== 200".
  if (stderrBuf.trim()) console.error(`[test server stderr]\n${stderrBuf}`);
  child?.kill();
  if (tmpDir) rmSync(tmpDir, { recursive: true, force: true });
});

/* ================================================================== auth */

describe("auth", () => {
  it("validates the bearer session", async () => {
    const res = await api("/auth/session");
    assert.equal(res.status, 200);
    assert.equal(res.body.email, "demo@megaboa.com");
  });

  it("rejects missing/invalid credentials", async () => {
    const noAuth = await api("/auth/session", { auth: false });
    assert.equal(noAuth.status, 401);
    const badEmail = await api("/auth/login", { method: "POST", body: { email: "nope", password: "1234" }, auth: false });
    assert.equal(badEmail.status, 400);
    const shortPw = await api("/auth/login", { method: "POST", body: { email: "a@b.co", password: "12" }, auth: false });
    assert.equal(shortPw.status, 401);
  });

  it("signs in any email with a password ≥ 4 chars", async () => {
    const res = await api("/auth/login", { method: "POST", body: { email: "qa@example.com", password: "test1234" }, auth: false });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.email, "qa@example.com");
  });

  it("issues a session via magic link", async () => {
    const link = await api("/auth/magic-link", { method: "POST", body: { email: "magic@example.com" }, auth: false });
    assert.equal(link.status, 200);
    const verify = await api("/auth/verify", { method: "POST", body: { email: "magic@example.com", token: link.body.token }, auth: false });
    assert.equal(verify.status, 200);
    const session = await api("/auth/session", { auth: false, method: "GET" });
    // separate token — check it directly
    const r = await fetch(`${BASE}/auth/session`, { headers: { authorization: `Bearer ${verify.body.token}` } });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).email, "magic@example.com");
    assert.equal(session.status, 401);
  });
});

/* =========================================================== businesses */

describe("businesses", () => {
  it("lists the seeded demo businesses", async () => {
    const res = await api("/businesses");
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 2);
    assert.deepEqual(res.body.map((b: { id: string }) => b.id).sort(), [DEMO, "biz_1795072892139"].sort());
  });

  it("creates a fully isolated business (no seeds)", async () => {
    const res = await api("/businesses", {
      method: "POST",
      body: { name: "QA Bakery", category: "Bakery", locations: ["QA Bakery — Downtown"] },
    });
    assert.equal(res.status, 201);
    qaBiz = res.body.id as string;
    assert.ok(qaBiz.startsWith("biz_"));
    assert.deepEqual(res.body.locations, ["QA Bakery — Downtown"]);

    for (const [path, len] of [
      [`/reviews${q(qaBiz)}`, 0],
      [`/contacts${q(qaBiz)}`, 0],
      [`/templates${q(qaBiz)}`, 0],
      [`/campaigns${q(qaBiz)}`, 0],
      [`/quick-requests${q(qaBiz)}`, 0],
      [`/employees${q(qaBiz)}`, 0],
      [`/topics${q(qaBiz)}`, 0],
      [`/social-posts${q(qaBiz)}`, 0],
    ] as const) {
      const r = await api(path);
      assert.equal(r.status, 200, path);
      assert.equal(r.body.length, len, path);
    }
  });

  it("404s for businesses you do not own", async () => {
    const list = await api("/reviews?businessId=biz_nope");
    assert.equal(list.status, 404);
    const patch = await api("/businesses/biz_nope", { method: "PATCH", body: { name: "x" } });
    assert.equal(patch.status, 404);
  });
});

/* =============================================================== reviews */

describe("reviews", () => {
  it("demo has the 12 seeded reviews", async () => {
    const res = await api(`/reviews${q(DEMO)}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 12);
  });

  it("reply round-trip: PUT → delete", async () => {
    const list = await api(`/reviews${q(DEMO)}`);
    const target = list.body.find((r: { replied: boolean }) => !r.replied);
    assert.ok(target, "an unreplied review exists");

    const saved = await api(`/reviews/${target.id}`, { method: "PUT", body: { reply: "Thanks for visiting!" } });
    assert.equal(saved.status, 200);
    assert.ok(saved.body.find((r: { id: string }) => r.id === target.id).replied);

    const cleared = await api(`/reviews/${target.id}/reply`, { method: "DELETE" });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.find((r: { id: string }) => r.id === target.id).replied, false);
  });

  it("generates an AI reply on the server", async () => {
    const list = await api(`/reviews${q(DEMO)}`);
    const target = list.body[0];
    const res = await api(`/reviews/${target.id}/ai-reply`, { method: "POST" });
    assert.equal(res.status, 200);
    assert.ok(typeof res.body.reply === "string" && res.body.reply.length > 20);
  });

  it("toggles widget visibility", async () => {
    const list = await api(`/reviews${q(DEMO)}`);
    const target = list.body[0];
    const before = !!target.hiddenFromWidgets;
    const res = await api(`/reviews/${target.id}/toggle-visibility`, { method: "POST" });
    assert.equal(res.body.find((r: { id: string }) => r.id === target.id).hiddenFromWidgets, !before);
    // restore
    await api(`/reviews/${target.id}/toggle-visibility`, { method: "POST" });
  });
});

/* ================================================= review create + import */

describe("reviews — manual create + CSV import", () => {
  /** Dedicated business so qaBiz stays empty for the later sentiment tests. */
  let revBiz = "";

  before(async () => {
    const res = await api("/businesses", {
      method: "POST",
      body: { name: "QA Reviews", category: "Bakery", locations: ["QA Reviews — Downtown"] },
    });
    assert.equal(res.status, 201);
    revBiz = res.body.id as string;
  });

  it("creates a review manually on an isolated business", async () => {
    const res = await api("/reviews", {
      method: "POST",
      body: {
        businessId: revBiz,
        review: {
          reviewerName: "QA Reviewer",
          source: "Google",
          rating: 4,
          text: "Great bakery, will come back.",
          date: "2026-12-01",
        },
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.length, 1);
    const r = res.body[0];
    assert.equal(r.reviewerName, "QA Reviewer");
    assert.equal(r.source, "Google");
    assert.equal(r.rating, 4);
    assert.equal(r.maxRating, 5);
    assert.equal(r.replied, false);
    assert.ok(String(r.date).startsWith("2026-12-01"));
  });

  it("validates required fields and ownership", async () => {
    const noName = await api("/reviews", {
      method: "POST",
      body: { businessId: revBiz, review: { text: "hi", rating: 5 } },
    });
    assert.equal(noName.status, 400);
    const noText = await api("/reviews", {
      method: "POST",
      body: { businessId: revBiz, review: { reviewerName: "x", rating: 5 } },
    });
    assert.equal(noText.status, 400);
    const noRating = await api("/reviews", {
      method: "POST",
      body: { businessId: revBiz, review: { reviewerName: "x", text: "y" } },
    });
    assert.equal(noRating.status, 400);
    const foreign = await api("/reviews", {
      method: "POST",
      body: { businessId: "biz_nope", review: { reviewerName: "x", text: "y", rating: 5 } },
    });
    assert.equal(foreign.status, 404);
  });

  it("imports CSV rows (quoted commas) and skips invalid rows", async () => {
    const csv = [
      "Reviewer Name,Source,Rating,Date,Text",
      '"Doe, Jane",Google,5,2026-11-20,"Amazing pastries, best in town!"',
      "Sam,Facebook,4,2026-11-21,Lovely staff",
      ",Google,5,2026-11-22,Missing name should skip",
      "NoRating,Google,,2026-11-23,Missing rating should skip",
    ].join("\n");
    const res = await api("/reviews/import", { method: "POST", body: { businessId: revBiz, csv } });
    assert.equal(res.status, 200);
    assert.equal(res.body.imported, 2);
    assert.equal(res.body.skipped, 2);
    const jane = res.body.list.find(
      (r: { reviewerName: string; text: string; source: string }) => r.reviewerName === "Doe, Jane",
    );
    assert.ok(jane, "quoted reviewer name preserved");
    assert.equal(jane.text, "Amazing pastries, best in town!");
    assert.equal(jane.source, "Google");
    assert.equal(res.body.list.length, 3); // 1 manual + 2 imported
  });

  it("rejects malformed import payloads", async () => {
    const noHeader = await api("/reviews/import", {
      method: "POST",
      body: { businessId: revBiz, csv: "only one line" },
    });
    assert.equal(noHeader.status, 400);
    const badCols = await api("/reviews/import", {
      method: "POST",
      body: { businessId: revBiz, csv: "A,B\n1,2" },
    });
    assert.equal(badCols.status, 400);
    const foreign = await api("/reviews/import", {
      method: "POST",
      body: { businessId: "biz_nope", csv: "Reviewer Name,Rating,Text\nx,5,y" },
    });
    assert.equal(foreign.status, 404);
  });

  it("keeps businesses isolated", async () => {
    const demo = await api(`/reviews${q(DEMO)}`);
    assert.equal(demo.body.length, 12); // demo untouched by revBiz writes
    const rev = await api(`/reviews${q(revBiz)}`);
    assert.equal(rev.body.length, 3); // 1 manual + 2 imported
    const qa = await api(`/reviews${q(qaBiz)}`);
    assert.equal(qa.body.length, 0); // qaBiz still empty for later suites
  });

  it("edits a review in place", async () => {
    const before = (await api(`/reviews${q(revBiz)}`)).body as Array<{ id: string; reviewerName: string }>;
    const maria = before.find((r) => r.reviewerName === "QA Reviewer")!;
    assert.ok(maria);

    const ok = await api(`/reviews/${maria.id}`, {
      method: "PATCH",
      body: { text: "Updated: excellent croissants!", rating: 3 },
    });
    assert.equal(ok.status, 200);
    const edited = (ok.body as Array<{ id: string; text: string; rating: number }>).find((r) => r.id === maria.id)!;
    assert.equal(edited.text, "Updated: excellent croissants!");
    assert.equal(edited.rating, 3);

    const emptyText = await api(`/reviews/${maria.id}`, { method: "PATCH", body: { text: "   " } });
    assert.equal(emptyText.status, 400);
    const badSource = await api(`/reviews/${maria.id}`, { method: "PATCH", body: { source: "Telegraph" } });
    assert.equal(badSource.status, 400);
    const missing = await api("/reviews/r_does_not_exist", { method: "PATCH", body: { text: "x" } });
    assert.equal(missing.status, 404);

    // ownership: a different signed-in user cannot edit this review
    const other = await api("/auth/login", {
      method: "POST",
      body: { email: "qa@example.com", password: "test1234" },
      auth: false,
    });
    const foreign = await fetch(`${BASE}/reviews/${maria.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", authorization: `Bearer ${other.body.token}` },
      body: JSON.stringify({ text: "hijacked" }),
    });
    assert.equal(foreign.status, 404);
    assert.equal((await api(`/reviews${q(revBiz)}`)).body.length, 3); // count unchanged
  });

  it("deletes a review", async () => {
    const before = (await api(`/reviews${q(revBiz)}`)).body as Array<{ id: string; reviewerName: string }>;
    const imported = before.find((r) => r.reviewerName === "Doe, Jane")!;
    assert.ok(imported);

    const del = await api(`/reviews/${imported.id}`, { method: "DELETE" });
    assert.equal(del.status, 200);
    assert.equal(del.body.length, 2);
    assert.ok(!(del.body as Array<{ id: string }>).some((r) => r.id === imported.id));

    const again = await api(`/reviews/${imported.id}`, { method: "DELETE" });
    assert.equal(again.status, 404);

    // ownership: another signed-in user cannot delete a review that still exists
    const remaining = (await api(`/reviews${q(revBiz)}`)).body as Array<{ id: string }>;
    const other = await api("/auth/login", {
      method: "POST",
      body: { email: "other@example.com", password: "test1234" },
      auth: false,
    });
    const foreign = await fetch(`${BASE}/reviews/${remaining[0].id}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${other.body.token}` },
    });
    assert.equal(foreign.status, 404);
    assert.equal((await api(`/reviews${q(revBiz)}`)).body.length, 2);
    assert.equal((await api(`/reviews${q(DEMO)}`)).body.length, 12); // demo untouched
  });
});

/* ============================================================ engagement */

describe("contacts", () => {
  it("is never seeded", async () => {
    const res = await api(`/contacts${q(DEMO)}`);
    assert.deepEqual(res.body, []);
  });

  it("create → delete round-trip", async () => {
    const created = await api("/contacts", {
      method: "POST",
      body: { businessId: DEMO, contact: { id: "c_test", firstName: "Temp", lastName: "Contact", email: "t@example.com", phone: "+1 555-000-0000", addedAt: "2026-12-04", tags: [] } },
    });
    assert.equal(created.body.length, 1);
    const deleted = await api(`/contacts/c_test${q(DEMO)}`, { method: "DELETE" });
    assert.equal(deleted.body.length, 0);
  });

  it("parses CSV imports server-side", async () => {
    const res = await api("/contacts/import", {
      method: "POST",
      body: { businessId: DEMO, csv: "firstName,lastName,email,phone\nTest,Importer,importer@example.com,+1 555-000-0002\n" },
    });
    assert.equal(res.status, 200);
    assert.equal(res.body.imported, 1);
    assert.equal(res.body.list.length, 1);
    assert.equal(res.body.list[0].firstName, "Test");
    await api(`/contacts/${res.body.list[0].id}${q(DEMO)}`, { method: "DELETE" });
    assert.equal((await api(`/contacts${q(DEMO)}`)).body.length, 0);
  });
});

describe("templates", () => {
  it("demo seeds 3, new business starts empty", async () => {
    assert.equal((await api(`/templates${q(DEMO)}`)).body.length, 3);
    assert.equal((await api(`/templates${q(qaBiz)}`)).body.length, 0);
  });

  it("create → delete round-trip", async () => {
    const template = { id: "tpl_test", name: "QA Template", channel: "SMS", status: "Active", subject: "", body: "hi", date: "2026-12-04" };
    const created = await api("/templates", { method: "POST", body: { businessId: DEMO, template } });
    assert.equal(created.body.length, 4);
    const deleted = await api(`/templates/tpl_test${q(DEMO)}`, { method: "DELETE" });
    assert.equal(deleted.body.length, 3);
  });
});

describe("campaigns", () => {
  it("is never seeded", async () => {
    assert.equal((await api(`/campaigns${q(DEMO)}`)).body.length, 0);
  });

  it("create → delete round-trip", async () => {
    const campaign = { id: "cmp_test", name: "QA Campaign", channel: "Email", status: "Draft", listType: "all", contactCount: 0, delivered: 0, date: "2026-12-04", templateId: "tpl_1" };
    const created = await api("/campaigns", { method: "POST", body: { businessId: DEMO, campaign } });
    assert.equal(created.body.length, 1);
    const deleted = await api(`/campaigns/cmp_test${q(DEMO)}`, { method: "DELETE" });
    assert.equal(deleted.body.length, 0);
  });
});

describe("quick requests", () => {
  it("is never seeded; send appends a row", async () => {
    assert.equal((await api(`/quick-requests${q(DEMO)}`)).body.length, 0);
    const request = { id: "qr_test", recipientNames: ["Temp Contact"], templateName: "Post-Visit SMS", channel: "SMS", status: "Sent", date: "2026-12-04" };
    const created = await api("/quick-requests", { method: "POST", body: { businessId: DEMO, request } });
    assert.equal(created.body.length, 1);
    assert.equal((await api(`/quick-requests${q(qaBiz)}`)).body.length, 0);
  });
});

describe("review link", () => {
  it("demo keeps its captured short URL; new business derives a slug", async () => {
    const demo = await api(`/review-link${q(DEMO)}`);
    assert.equal(demo.body.shortUrl, "review.sunnycafe.co/r/brooklyn");
    const qa = await api(`/review-link${q(qaBiz)}`);
    assert.equal(qa.body.shortUrl, "review.qa-bakery.co/r/qa-bakery");
  });

  it("PUT persists settings", async () => {
    const before = (await api(`/review-link${q(DEMO)}`)).body;
    await api("/review-link", { method: "PUT", body: { businessId: DEMO, settings: { ...before, ratingThreshold: 4 } } });
    const after = await api(`/review-link${q(DEMO)}`);
    assert.equal(after.body.ratingThreshold, 4);
    assert.equal(after.body.shortUrl, before.shortUrl);
  });
});

/* =========================================================== people 2B */

describe("employees", () => {
  it("demo seeds 5, new business starts empty", async () => {
    assert.equal((await api(`/employees${q(DEMO)}`)).body.length, 5);
    assert.equal((await api(`/employees${q(qaBiz)}`)).body.length, 0);
  });

  it("create → delete round-trip", async () => {
    const employee = { id: "emp_test", name: "QA Barista", aliases: [], role: "Barista", active: true, visits: 0, attributedReviews: 0, joinedAt: "2026-12-04" };
    const created = await api("/employees", { method: "POST", body: { businessId: DEMO, employee } });
    assert.equal(created.body.length, 6);
    const deleted = await api(`/employees/emp_test${q(DEMO)}`, { method: "DELETE" });
    assert.equal(deleted.body.length, 5);
  });
});

describe("widget + opt-in", () => {
  it("widget settings round-trip", async () => {
    const before = (await api(`/widgets${q(DEMO)}`)).body;
    assert.ok(before.type && Array.isArray(before.sources));
    await api("/widgets", { method: "PUT", body: { businessId: DEMO, settings: { ...before, minRating: 3 } } });
    assert.equal((await api(`/widgets${q(DEMO)}`)).body.minRating, 3);
    // new business gets a neutral default (not demo's saved state)
    const qa = await api(`/widgets${q(qaBiz)}`);
    assert.notEqual(qa.body.minRating, 3);
  });

  it("opt-in settings round-trip", async () => {
    const before = (await api(`/optin${q(DEMO)}`)).body;
    assert.ok(before.shortUrl.includes("sunnycafe"));
    await api("/optin", { method: "PUT", body: { businessId: DEMO, settings: { ...before, title: "QA Title" } } });
    assert.equal((await api(`/optin${q(DEMO)}`)).body.title, "QA Title");
    const qa = await api(`/optin${q(qaBiz)}`);
    assert.ok(qa.body.shortUrl.includes("qa-bakery"));
  });

  it("public submit creates a Newsletter contact", async () => {
    const res = await api("/optin/submit", {
      method: "POST",
      body: { businessId: DEMO, data: { firstName: "News", lastName: "Reader", email: "news@example.com", phone: "+1 555-000-0003" } },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.contact.tags, ["Newsletter"]);
    const contacts = await api(`/contacts${q(DEMO)}`);
    assert.equal(contacts.body.length, 1);
    await api(`/contacts/${res.body.contact.id}${q(DEMO)}`, { method: "DELETE" });
    assert.equal((await api(`/contacts${q(DEMO)}`)).body.length, 0);
  });
});

/* ============================================================ visibility */

describe("visibility", () => {
  it("rank analysis is deterministic (49-point grid)", async () => {
    const path = `/rank-analysis${q(DEMO)}&keyword=coffee&radius=1&month=2026-11`;
    const a = await api(path);
    const b = await api(path);
    assert.equal(a.status, 200);
    assert.equal(a.body.points.length, 49);
    assert.deepEqual(a.body, b.body);
  });

  it("AI ranking covers the 4 providers with your business included", async () => {
    const res = await api(`/ai-ranking${q(DEMO)}&keyword=coffee&radius=1`);
    assert.equal(res.body.length, 4);
    assert.ok(res.body.some((p: { candidates: { isYou: boolean }[] }) => p.candidates.some((c) => c.isYou)));
  });

  it("GBP: demo profile vs PUT round-trip", async () => {
    const demo = await api(`/gbp${q(DEMO)}`);
    assert.equal(demo.body.info.businessName, "Sunny Café");
    await api("/gbp", { method: "PUT", body: { businessId: DEMO, profile: { ...demo.body, info: { ...demo.body.info, description: "QA description" } } } });
    assert.equal((await api(`/gbp${q(DEMO)}`)).body.info.description, "QA description");
  });

  it("website: demo theme vs PUT round-trip", async () => {
    const demo = await api(`/website${q(DEMO)}`);
    assert.equal(demo.body.theme, "olive");
    await api("/website", { method: "PUT", body: { businessId: DEMO, settings: { ...demo.body, metaTitle: "QA Meta" } } });
    assert.equal((await api(`/website${q(DEMO)}`)).body.metaTitle, "QA Meta");
    const qa = await api(`/website${q(qaBiz)}`);
    assert.notEqual(qa.body.metaTitle, "QA Meta");
  });

  it("social posts: never seeded, create → delete", async () => {
    assert.equal((await api(`/social-posts${q(DEMO)}`)).body.length, 0);
    const post = { id: "sp_test", type: "Post", platforms: ["Facebook"], description: "QA post", mediaEmoji: "☕", status: "Published", date: "2026-12-04" };
    const created = await api("/social-posts", { method: "POST", body: { businessId: DEMO, post } });
    assert.equal(created.body.length, 1);
    const deleted = await api(`/social-posts/sp_test${q(DEMO)}`, { method: "DELETE" });
    assert.equal(deleted.body.length, 0);
  });
});

/* =============================================================== agents */

describe("agents", () => {
  it("agent settings: demo enabled vs new business neutral", async () => {
    const demo = await api(`/agent-settings${q(DEMO)}`);
    assert.equal(demo.body.seo.enabled, true);
    assert.ok(demo.body.seo.keywords.includes("coffee"));
    const qa = await api(`/agent-settings${q(qaBiz)}`);
    assert.equal(qa.body.seo.enabled, false);
    assert.equal(qa.body.social.enabled, false);
    assert.equal(qa.body.geo.enabled, false);
  });

  it("agent settings PUT persists over the defaults", async () => {
    const before = (await api(`/agent-settings${q(DEMO)}`)).body;
    await api("/agent-settings", { method: "PUT", body: { businessId: DEMO, settings: { ...before, seo: { ...before.seo, tone: "Friendly" } } } });
    const after = await api(`/agent-settings${q(DEMO)}`);
    assert.equal(after.body.seo.tone, "Friendly");
    assert.equal(after.body.seo.enabled, true); // untouched fields survive
  });

  it("topics: demo seeds 4, CRUD round-trip, new business empty", async () => {
    assert.equal((await api(`/topics${q(DEMO)}`)).body.length, 4);
    const topic = { id: "tp_test", title: "QA Topic", description: "desc" };
    assert.equal((await api("/topics", { method: "POST", body: { businessId: DEMO, topic } })).body.length, 5);
    assert.equal((await api(`/topics/tp_test${q(DEMO)}`, { method: "DELETE" })).body.length, 4);
    assert.equal((await api(`/topics${q(qaBiz)}`)).body.length, 0);
  });

  it("articles: demo seeds 2 (Published + Pending)", async () => {
    const res = await api(`/articles${q(DEMO)}`);
    assert.equal(res.body.length, 2);
    assert.deepEqual(res.body.map((a: { status: string }) => a.status).sort(), ["Pending", "Published"]);
  });

  it("activity feed: demo seeds 5", async () => {
    assert.equal((await api(`/activities${q(DEMO)}`)).body.length, 5);
    assert.equal((await api(`/activities${q(qaBiz)}`)).body.length, 0);
  });

  it("cover library: demo seeds 3, CRUD round-trip", async () => {
    assert.equal((await api(`/library${q(DEMO)}`)).body.length, 3);
    const photo = { id: "lib_test", src: "☕", used: false, addedAt: "2026-12-04" };
    assert.equal((await api("/library", { method: "POST", body: { businessId: DEMO, photo } })).body.length, 4);
    assert.equal((await api(`/library/lib_test${q(DEMO)}`, { method: "DELETE" })).body.length, 3);
  });

  it("chat: seed conversation + live plan (tool + stats)", async () => {
    const convos = await api(`/conversations${q(DEMO)}`);
    assert.equal(convos.body.length, 1);
    assert.equal(convos.body[0].messages.length, 4);

    const toolPlan = await api("/chat/plan", { method: "POST", body: { businessId: DEMO, text: "reply to my reviews" } });
    assert.equal(toolPlan.body.tool.name, "bulk_reply_reviews");

    const statsPlan = await api("/chat/plan", { method: "POST", body: { businessId: DEMO, text: "how many reviews do I have?" } });
    assert.ok(/review/i.test(statsPlan.body.text));
    assert.equal(statsPlan.body.tool ?? null, null);

    // CRUD: add + delete a conversation
    const convo = { id: "cv_test", title: "QA Chat", messages: [], updatedAt: "2026-12-04T10:00:00" };
    assert.equal((await api("/conversations", { method: "POST", body: { businessId: DEMO, conversation: convo } })).body.length, 2);
    assert.equal((await api(`/conversations/cv_test${q(DEMO)}`, { method: "DELETE" })).body.length, 1);
  });

  it("bulk reply cycle: start → stop → reset", async () => {
    const start = await api("/bulk-reply/start", { method: "POST", body: { businessId: DEMO } });
    assert.equal(start.body.status, "inProgress");
    assert.equal(start.body.planned, 5); // Google safe cap of 5/day
    const stop = await api("/bulk-reply/stop", { method: "POST", body: { businessId: DEMO } });
    assert.equal(stop.body.status, "stopped");
    const reset = await api("/bulk-reply/reset", { method: "POST", body: { businessId: DEMO } });
    assert.equal(reset.body.planned, 0);
  });
});

/* ============================================================= settings */

describe("settings", () => {
  it("limits: demo usage + Gold plan vs new business Free/zero", async () => {
    const demo = await api(`/limits${q(DEMO)}`);
    assert.deepEqual(demo.body.usage, { sms: 42, email: 613, whatsapp: 27, aiTokens: 412_500 });
    assert.equal(demo.body.plan.id, "gold");
    const qa = await api(`/limits${q(qaBiz)}`);
    assert.deepEqual(qa.body.usage, { sms: 0, email: 0, whatsapp: 0, aiTokens: 0 });
    assert.equal(qa.body.plan.id, "free");
  });

  it("usage bump persists", async () => {
    const res = await api("/usage", { method: "POST", body: { businessId: DEMO, channel: "sms", amount: 3 } });
    assert.equal(res.body.sms, 45);
    assert.equal((await api(`/limits${q(DEMO)}`)).body.usage.sms, 45);
  });

  it("billing: plan, funds, coupons (valid + invalid)", async () => {
    const before = await api(`/billing${q(DEMO)}`);
    assert.equal(before.body.state.planId, "gold");
    assert.equal(before.body.state.credits, 4250);

    const silver = await api("/billing/plan", { method: "POST", body: { businessId: DEMO, planId: "silver" } });
    assert.equal(silver.body.planId, "silver");
    const funds = await api("/billing/funds", { method: "POST", body: { businessId: DEMO } });
    assert.equal(funds.body.credits, 5250);

    const coupon = await api("/billing/coupon", { method: "POST", body: { businessId: DEMO, code: "save20" } });
    assert.equal(coupon.body.coupon, "SAVE20");
    const invalid = await api("/billing/coupon", { method: "POST", body: { businessId: DEMO, code: "NOPE" } });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error, "invalidCoupon");
    const removed = await api(`/billing/coupon${q(DEMO)}`, { method: "DELETE" });
    assert.equal(removed.body.coupon, null);

    const unknownPlan = await api("/billing/plan", { method: "POST", body: { businessId: DEMO, planId: "diamond" } });
    assert.equal(unknownPlan.status, 400);
  });

  it("account: stable API key, patch, regenerate", async () => {
    const a = await api(`/account${q(DEMO)}`);
    const b = await api(`/account${q(DEMO)}`);
    assert.equal(a.body.apiKey, b.body.apiKey);
    assert.ok(a.body.apiKey.startsWith("mb_live_sk_"));
    assert.equal(a.body.fullName, "Demo");
    assert.equal(a.body.billingInfo.city, "Brooklyn");

    const patched = await api("/account", { method: "PATCH", body: { businessId: DEMO, patch: { fullName: "Sunny Owner" } } });
    assert.equal(patched.body.fullName, "Sunny Owner");
    assert.equal(patched.body.apiKey, a.body.apiKey);

    const regenerated = await api("/account/regenerate-key", { method: "POST", body: { businessId: DEMO } });
    assert.notEqual(regenerated.body.apiKey, a.body.apiKey);

    const qa = await api(`/account${q(qaBiz)}`);
    assert.equal(qa.body.billingInfo, null);
    assert.notEqual(qa.body.fullName, "Sunny Owner");
  });

  it("team: owner + 2 staff vs owner-only, CRUD", async () => {
    const demo = await api(`/team${q(DEMO)}`);
    assert.equal(demo.body.length, 3);
    assert.deepEqual(demo.body.map((m: { role: string }) => m.role), ["Owner", "Staff", "Staff"]);
    assert.equal(demo.body[0].isYou, true);

    const member = { id: "tm_test", fullName: "QA Member", email: "qa.member@example.com", role: "Staff", language: "English", locations: [], welcomeEmail: false };
    assert.equal((await api("/team", { method: "POST", body: { businessId: DEMO, member } })).body.length, 4);
    assert.equal((await api(`/team/tm_test${q(DEMO)}`, { method: "DELETE" })).body.length, 3);

    const qa = await api(`/team${q(qaBiz)}`);
    assert.equal(qa.body.length, 1);
    assert.equal(qa.body[0].role, "Owner");
    assert.equal(qa.body[0].isYou, true);
  });

  it("notifications: demo seeds vs neutral defaults, PUT round-trip", async () => {
    const demo = await api(`/notifications${q(DEMO)}`);
    assert.equal(demo.body.events.daily_summary, true);
    assert.deepEqual(demo.body.emails, ["hello@sunnycafe.com"]);
    await api("/notifications", { method: "PUT", body: { businessId: DEMO, prefs: { ...demo.body, events: { ...demo.body.events, daily_summary: false } } } });
    assert.equal((await api(`/notifications${q(DEMO)}`)).body.events.daily_summary, false);

    const qa = await api(`/notifications${q(qaBiz)}`);
    assert.equal(qa.body.events.daily_summary, false);
    assert.equal(qa.body.events.new_review, true); // baseline always on
    assert.deepEqual(qa.body.emails, []);
  });

  it("history: demo seeds, AI log bumps token quota, message log appends", async () => {
    const demo = await api(`/history${q(DEMO)}`);
    assert.equal(demo.body.messages.length, 6);
    assert.equal(demo.body.ai.length, 7);

    const tokensBefore = (await api(`/limits${q(DEMO)}`)).body.usage.aiTokens;
    const ai = await api("/history/ai", { method: "POST", body: { businessId: DEMO, feature: "review_reply", tokens: 500 } });
    assert.equal(ai.body.ai.length, 8);
    assert.equal(ai.body.ai[0].feature, "review_reply");
    assert.equal((await api(`/limits${q(DEMO)}`)).body.usage.aiTokens, tokensBefore + 500);

    const msg = await api("/history/message", {
      method: "POST",
      body: { businessId: DEMO, entry: { contactName: "QA Person", contactMethod: "+1 000", channel: "SMS", category: "quick_request", date: "2026-12-04 10:00", status: "sent", message: "hello" } },
    });
    assert.equal(msg.body.messages.length, 7);

    const qa = await api(`/history${q(qaBiz)}`);
    assert.equal(qa.body.messages.length, 0);
    assert.equal(qa.body.ai.length, 0);
  });

  it("integrations: demo connected vs neutral, PUT round-trip", async () => {
    const demo = await api(`/integrations${q(DEMO)}`);
    assert.equal(demo.body.reviewSites.google.connected, true);
    assert.equal(demo.body.reviewSites.yelp.connected, true);
    assert.equal(demo.body.social.facebook.connected, true);
    await api("/integrations", { method: "PUT", body: { businessId: DEMO, state: { ...demo.body, whatsapp: null } } });
    assert.equal((await api(`/integrations${q(DEMO)}`)).body.whatsapp, null);

    const qa = await api(`/integrations${q(qaBiz)}`);
    assert.equal(qa.body.reviewSites.google.connected, true);
    assert.equal(Object.keys(qa.body.social).length, 0);
  });

  it("location extras: ensure vs business.locations, patch + prune", async () => {
    const demo = await api(`/locations-ex${q(DEMO)}`);
    const entry = demo.body["Sunny Café — Brooklyn"];
    assert.ok(entry?.id.startsWith("loc_"));
    assert.equal(entry.twoWaySms, true);

    const patched = await api("/locations-ex", { method: "POST", body: { businessId: DEMO, name: "Sunny Café — Brooklyn", patch: { twoWaySms: false } } });
    assert.equal(patched.body["Sunny Café — Brooklyn"].twoWaySms, false);
    assert.equal(patched.body["Sunny Café — Brooklyn"].id, entry.id);

    await api(`/locations-ex${q(DEMO)}&name=${encodeURIComponent("Sunny Café — Brooklyn")}`, { method: "DELETE" });
    const after = await api(`/locations-ex${q(DEMO)}`);
    // still a current location → re-ensured on read, without the saved extras
    assert.ok(after.body["Sunny Café — Brooklyn"]);
    assert.equal(after.body["Sunny Café — Brooklyn"].twoWaySms, undefined);

    const qa = await api(`/locations-ex${q(qaBiz)}`);
    assert.ok(qa.body["QA Bakery — Downtown"]?.id.startsWith("loc_"));
    assert.equal(qa.body["QA Bakery — Downtown"].twoWaySms, undefined);
  });
});

/* ========================================================== performance */

describe("performance dashboard", () => {
  it("demo gets the captured Brooklyn café market", async () => {
    const res = await api(`/performance/competitors${q(DEMO)}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 7);
    assert.equal(res.body[0].name, "Brooklyn Bean & Brew");
    assert.equal(res.body[0].reviews, 214);
  });

  it("new business gets a deterministic market of its own", async () => {
    const a = await api(`/performance/competitors${q(qaBiz)}`);
    const b = await api(`/performance/competitors${q(qaBiz)}`);
    assert.equal(a.body.length, 7);
    assert.deepEqual(a.body, b.body);
    assert.ok(a.body.some((p: { name: string }) => p.name === "Downtown Bakery Co."));
    assert.ok(!a.body.some((p: { name: string }) => p.name === "Brooklyn Bean & Brew"));
  });

  it("demo Google performance mirrors the captured report", async () => {
    const res = await api(`/performance/google${q(DEMO)}`);
    assert.equal(res.body.searchViews, 1620);
    assert.equal(res.body.mapsViews, 1220);
    assert.equal(res.body.websiteClicks, 186);
    assert.equal(res.body.callClicks, 74);
    assert.equal(res.body.directionRequests, 132);
    assert.equal(res.body.conversations, 21);
    assert.equal(res.body.delta.search, 18);
    assert.equal(res.body.daily.length, 30);
    assert.equal(res.body.keywords[0].q, "sunny cafe brooklyn");
  });

  it("new business gets derived numbers + its own keywords", async () => {
    const res = await api(`/performance/google${q(qaBiz)}`);
    assert.notEqual(res.body.searchViews, 1620);
    assert.equal(res.body.daily.length, 30);
    assert.equal(res.body.keywords[0].q, "qa bakery");
  });

  it("404s unknown businesses and 401s without a session", async () => {
    assert.equal((await api(`/performance/competitors?businessId=biz_nope`)).status, 404);
    assert.equal((await api(`/performance/competitors${q(DEMO)}`, { auth: false })).status, 401);
  });
});

/* ============================================ validation & error paths */

describe("validation & error paths", () => {
  it("auth: magic-link validation", async () => {
    const badEmail = await api("/auth/magic-link", { method: "POST", body: { email: "nope" }, auth: false });
    assert.equal(badEmail.status, 400);
    const badToken = await api("/auth/verify", { method: "POST", body: { email: "x@y.co", token: "bogus" }, auth: false });
    assert.equal(badToken.status, 401);
  });

  it("businesses: create requires a name", async () => {
    const res = await api("/businesses", { method: "POST", body: { name: "   " } });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /name/i);
  });

  it("reviews: reply validation + unknown ids", async () => {
    assert.equal((await api("/reviews/r_nope", { method: "PUT", body: { reply: "x" } })).status, 404);
    const list = await api(`/reviews${q(DEMO)}`);
    assert.equal((await api(`/reviews/${list.body[0].id}`, { method: "PUT", body: { reply: "  " } })).status, 400);
    assert.equal((await api("/reviews/r_nope/reply", { method: "DELETE" })).status, 404);
    assert.equal((await api("/reviews/r_nope/toggle-visibility", { method: "POST" })).status, 404);
    assert.equal((await api("/reviews/r_nope/ai-reply", { method: "POST" })).status, 404);
  });

  it("contacts: id/business validation + empty CSV", async () => {
    assert.equal((await api("/contacts", { method: "POST", body: { businessId: DEMO, contact: { firstName: "x" } } })).status, 400);
    assert.equal((await api(`/contacts/c_nope${q(DEMO)}`, { method: "DELETE" })).status, 404);
    assert.equal((await api("/contacts/import", { method: "POST", body: { businessId: DEMO, csv: "nothing here" } })).status, 400);
    assert.equal((await api("/contacts/import", { method: "POST", body: { businessId: "biz_nope", csv: "a,b\n1,2\n" } })).status, 404);
    assert.equal((await api("/contacts", { method: "POST", body: { businessId: "biz_nope", contact: { id: "c_x" } } })).status, 404);
  });

  it("templates, campaigns, quick requests: id/business validation", async () => {
    assert.equal((await api("/templates", { method: "POST", body: { businessId: DEMO, template: { name: "x" } } })).status, 400);
    assert.equal((await api(`/templates/tpl_nope${q(DEMO)}`, { method: "DELETE" })).status, 404);
    assert.equal((await api("/campaigns", { method: "POST", body: { businessId: DEMO, campaign: { name: "x" } } })).status, 400);
    assert.equal((await api(`/campaigns/cmp_nope${q(DEMO)}`, { method: "DELETE" })).status, 404);
    assert.equal((await api("/quick-requests", { method: "POST", body: { businessId: DEMO, request: { recipientNames: [] } } })).status, 400);
    assert.equal((await api("/quick-requests", { method: "POST", body: { businessId: "biz_nope", request: { id: "qr_x" } } })).status, 404);
  });

  it("review link, widget, opt-in: settings validation", async () => {
    assert.equal((await api("/review-link", { method: "PUT", body: { businessId: DEMO, settings: {} } })).status, 400);
    assert.equal((await api("/review-link", { method: "PUT", body: { businessId: "biz_nope", settings: { shortUrl: "x" } } })).status, 404);
    assert.equal((await api("/widgets", { method: "PUT", body: { businessId: DEMO, settings: {} } })).status, 400);
    assert.equal((await api("/widgets", { method: "PUT", body: { businessId: "biz_nope", settings: { type: "grid" } } })).status, 404);
    assert.equal((await api("/optin", { method: "PUT", body: { businessId: DEMO, settings: {} } })).status, 400);
    assert.equal((await api("/optin", { method: "PUT", body: { businessId: "biz_nope", settings: { shortUrl: "x" } } })).status, 404);
    assert.equal((await api("/optin/submit", { method: "POST", body: { businessId: "biz_nope", data: {} } })).status, 404);
  });

  it("employees: id/business validation", async () => {
    assert.equal((await api("/employees", { method: "POST", body: { businessId: DEMO, employee: { name: "x" } } })).status, 400);
    assert.equal((await api("/employees", { method: "POST", body: { businessId: "biz_nope", employee: { id: "e_x", name: "x" } } })).status, 404);
    assert.equal((await api("/employees/e_x", { method: "DELETE" })).status, 404); // missing businessId
  });

  it("visibility: profile/settings/post validation", async () => {
    assert.equal((await api("/gbp", { method: "PUT", body: { businessId: DEMO } })).status, 400);
    assert.equal((await api(`/gbp${q("biz_nope")}`)).status, 404);
    assert.equal((await api("/website", { method: "PUT", body: { businessId: DEMO } })).status, 400);
    assert.equal((await api("/website", { method: "PUT", body: { businessId: "biz_nope", settings: {} } })).status, 404);
    assert.equal((await api("/social-posts", { method: "POST", body: { businessId: DEMO, post: { description: "x" } } })).status, 400);
    assert.equal((await api("/social-posts", { method: "POST", body: { businessId: "biz_nope", post: { id: "sp_x" } } })).status, 404);
    assert.equal((await api(`/rank-analysis${q("biz_nope")}&keyword=k&radius=1&month=2026-11`)).status, 404);
  });

  it("agents: settings/topic/article/photo/conversation validation", async () => {
    assert.equal((await api("/agent-settings", { method: "PUT", body: { businessId: DEMO } })).status, 400);
    assert.equal((await api("/agent-settings", { method: "PUT", body: { businessId: "biz_nope", settings: {} } })).status, 404);
    assert.equal((await api("/topics", { method: "POST", body: { businessId: DEMO, topic: {} } })).status, 400);
    assert.equal((await api("/articles", { method: "POST", body: { businessId: DEMO, article: {} } })).status, 400);
    assert.equal((await api("/library", { method: "POST", body: { businessId: DEMO, photo: {} } })).status, 400);
    assert.equal((await api("/conversations", { method: "POST", body: { businessId: DEMO, conversation: {} } })).status, 400);
    assert.equal((await api("/chat/plan", { method: "POST", body: { businessId: "biz_nope", text: "hi" } })).status, 404);
    assert.equal((await api("/bulk-reply/start", { method: "POST", body: { businessId: "biz_nope" } })).status, 404);
    assert.equal((await api("/bulk-reply/tick", { method: "POST", body: { businessId: "biz_nope" } })).status, 404);
  });

  it("settings: payload validation + unknown businesses", async () => {
    assert.equal((await api("/usage", { method: "POST", body: { businessId: DEMO, channel: "carrierPigeon", amount: 1 } })).status, 400);
    assert.equal((await api("/usage", { method: "POST", body: { businessId: DEMO, channel: "sms", amount: -3 } })).status, 400);
    assert.equal((await api("/usage", { method: "POST", body: { businessId: "biz_nope", channel: "sms", amount: 1 } })).status, 404);
    assert.equal((await api("/billing/plan", { method: "POST", body: { businessId: "biz_nope", planId: "gold" } })).status, 404);
    assert.equal((await api("/billing/funds", { method: "POST", body: { businessId: "biz_nope" } })).status, 404);
    assert.equal((await api("/account", { method: "PATCH", body: { businessId: "biz_nope", patch: {} } })).status, 404);
    assert.equal((await api("/account/billing-info", { method: "PUT", body: { businessId: DEMO } })).status, 400);
    assert.equal((await api("/team", { method: "POST", body: { businessId: DEMO, member: {} } })).status, 400);
    assert.equal((await api("/notifications", { method: "PUT", body: { businessId: DEMO } })).status, 400);
    assert.equal((await api("/history/ai", { method: "POST", body: { businessId: DEMO, feature: "x", tokens: -1 } })).status, 400);
    assert.equal((await api("/history/message", { method: "POST", body: { businessId: DEMO } })).status, 400);
    assert.equal((await api("/integrations", { method: "PUT", body: { businessId: DEMO } })).status, 400);
    assert.equal((await api("/locations-ex", { method: "POST", body: { businessId: DEMO } })).status, 400);
    assert.equal((await api("/locations-ex", { method: "POST", body: { businessId: "biz_nope", name: "x" } })).status, 404);
    assert.equal((await api(`/locations-ex${q("biz_nope")}`, { method: "DELETE" })).status, 404);
  });
});

/* ============================================================= sentiment */

describe("sentiment report", () => {
  it("demo keeps its captured Sunny Café report", async () => {
    const res = await api(`/performance/sentiment${q(DEMO)}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.updatedAt, "2026-11-01");
    assert.match(res.body.summary, /very positive/);
    assert.equal(res.body.whatsGoingWell.length, 3);
    assert.equal(res.body.actionPlan.length, 4);
    assert.deepEqual(res.body, DEMO_SENTIMENT);
  });

  it("new business gets an empty-state report, deterministically", async () => {
    const a = await api(`/performance/sentiment${q(qaBiz)}`);
    assert.equal(a.status, 200);
    assert.deepEqual(a.body.whatsGoingWell, []);
    assert.deepEqual(a.body.areasToImprove, []);
    assert.match(a.body.summary, /No reviews yet/);
    assert.ok(a.body.actionPlan.length >= 1);
    const b = await api(`/performance/sentiment${q(qaBiz)}`);
    assert.deepEqual(a.body, b.body);
    assert.equal((await api(`/performance/sentiment?businessId=biz_nope`)).status, 404);
    assert.equal((await api(`/performance/sentiment${q(DEMO)}`, { auth: false })).status, 401);
  });

  it("derives strengths, friction and an action plan from real reviews", () => {
    // Annotated so the literals are checked against Review (source union,
    // maxRating 5 | 10) instead of widening to string/number.
    const sample: Review[] = [
      { id: "s1", reviewerName: "A", source: "Google", rating: 5, maxRating: 5, text: "Friendly staff and great coffee, quick service!", date: "2026-11-02T10:00:00", replied: false, hiddenFromWidgets: false },
      { id: "s2", reviewerName: "B", source: "Google", rating: 2, maxRating: 5, text: "Long wait and it was noisy inside. Cold food too.", date: "2026-11-01T10:00:00", replied: false, hiddenFromWidgets: false },
    ];
    const r = buildSentimentReport(sample);
    assert.ok(r.summary.includes("3.5/5 across 2 reviews"));
    assert.ok(r.whatsGoingWell.length >= 2);
    assert.ok(r.areasToImprove.length >= 2);
    assert.ok(r.actionPlan.length >= 2);
    assert.equal(r.updatedAt, "2026-11-02");
    assert.deepEqual(buildSentimentReport(sample), r); // deterministic
    const empty = buildSentimentReport([]);
    assert.deepEqual(empty.whatsGoingWell, []);
    assert.equal(empty.updatedAt, "");
  });
});

/* ========================================================= auth — logout */

/* ======================================================= backup & restore */

describe("backup & restore", () => {
  it("exports the full store as a download", async () => {
    const r = await fetch(`${BASE}/backup`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(r.status, 200);
    assert.match(
      String(r.headers.get("content-disposition")),
      /attachment; filename="megaboa-backup-\d{4}-\d{2}-\d{2}\.json"/,
    );
    const snap = (await r.json()) as { users: unknown[]; businesses: unknown[]; reviews: Record<string, unknown> };
    assert.ok(Array.isArray(snap.users) && snap.users.length >= 1);
    assert.ok(Array.isArray(snap.businesses) && snap.businesses.length >= 2);
    assert.equal(typeof snap.reviews, "object");
    assert.equal((await api("/backup", { auth: false })).status, 401); // never public
  });

  it("rejects invalid restore payloads", async () => {
    assert.equal((await api("/backup/restore", { method: "POST", body: { store: "not-an-object" } })).status, 400);
    assert.equal((await api("/backup/restore", { method: "POST", body: {} })).status, 400);
    assert.equal((await api("/backup/restore", { method: "POST", body: { store: [] } })).status, 400);
    assert.equal(
      (await api("/backup/restore", { method: "POST", body: { store: { users: [], businesses: [] } } })).status,
      400,
    ); // missing reviews
  });

  it("round-trips a restore without losing the session", async () => {
    const snap = (await api("/backup")).body;
    const before = (await api("/businesses")).body.length;
    const res = await api("/backup/restore", { method: "POST", body: { store: snap } });
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
    assert.equal((await api("/auth/session")).status, 200); // caller stays signed in
    assert.equal((await api("/businesses")).body.length, before);
    assert.equal((await api(`/reviews${q(DEMO)}`)).body.length, 12); // data intact
  });
});

describe("logout", () => {
  it("revokes the session token", async () => {
    const login = await api("/auth/login", { method: "POST", body: { email: "qa@example.com", password: "test1234" }, auth: false });
    const t = login.body.token as string;
    const ok = await fetch(`${BASE}/auth/session`, { headers: { authorization: `Bearer ${t}` } });
    assert.equal(ok.status, 200);
    await fetch(`${BASE}/auth/logout`, { method: "POST", headers: { authorization: `Bearer ${t}` } });
    const gone = await fetch(`${BASE}/auth/session`, { headers: { authorization: `Bearer ${t}` } });
    assert.equal(gone.status, 401);
    // the main suite token still works
    assert.equal((await api("/auth/session")).status, 200);
  });
});

/* ==================================== signup allowlist (public hosting) */

describe("signup allowlist (public hosting)", () => {
  // A second server instance booted invite-only, to exercise the
  // SIGNUP_ALLOWLIST gate that protects a publicly tunneled deployment.
  const PORT2 = 5200;
  const BASE2 = `http://127.0.0.1:${PORT2}/api`;
  let child2: ChildProcess | null = null;
  let tmp2 = "";

  const post2 = async (path: string, body: unknown): Promise<Res> => {
    const r = await fetch(`${BASE2}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    let parsed: Res["body"] = null;
    try {
      parsed = await r.json();
    } catch {
      /* non-JSON body */
    }
    return { status: r.status, body: parsed };
  };

  before(async () => {
    tmp2 = mkdtempSync(join(tmpdir(), "megaboa-allow-"));
    child2 = spawn(process.execPath, [tsxCli, "server/index.ts"], {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: String(PORT2),
        STORE_PATH: join(tmp2, "store.json"),
        NODE_ENV: "test",
        // Invite-only deployment — odd casing on purpose (gate must normalize).
        SIGNUP_ALLOWLIST: "Owner@Example.com",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try {
        up = (await fetch(`${BASE2}/health`)).ok;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    if (!up) throw new Error("allowlist test server did not start");
  });

  after(() => {
    child2?.kill();
    if (tmp2) rmSync(tmp2, { recursive: true, force: true });
  });

  it("rejects password signups outside the allowlist", async () => {
    const r = await post2("/auth/login", { email: "stranger@example.com", password: "secret123" });
    assert.equal(r.status, 403);
    assert.match(String(r.body.error), /invite-only/i);
    // no account was created — a different password still gets 403
    const retry = await post2("/auth/login", { email: "stranger@example.com", password: "otherpass" });
    assert.equal(retry.status, 403);
  });

  it("accepts allowlisted addresses case-insensitively and keeps repeat sign-ins working", async () => {
    const r = await post2("/auth/login", { email: "  owner@example.com ", password: "secret123" });
    assert.equal(r.status, 200);
    assert.equal(r.body.email, "owner@example.com");
    const again = await post2("/auth/login", { email: "owner@example.com", password: "secret123" });
    assert.equal(again.status, 200);
  });

  it("gates magic-link requests", async () => {
    assert.equal((await post2("/auth/magic-link", { email: "stranger@example.com" })).status, 403);
    const ok = await post2("/auth/magic-link", { email: "owner@example.com" });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.token);
  });

  it("gates magic-link verification before the token check", async () => {
    assert.equal((await post2("/auth/verify", { email: "stranger@example.com", token: "any-token" })).status, 403);
    // allowlisted address, fake token → the normal 401 still applies
    assert.equal((await post2("/auth/verify", { email: "owner@example.com", token: "bogus" })).status, 401);
  });
});

/* ================================= auth rate limit (public hosting) */

describe("auth rate limit (public hosting)", () => {
  // A third server instance with a tiny budget, to exercise the per-client
  // limiter that protects a publicly tunneled deployment from brute force.
  const PORT3 = 5201;
  const BASE3 = `http://127.0.0.1:${PORT3}/api`;
  let child3: ChildProcess | null = null;
  let tmp3 = "";

  const post3 = async (path: string, body: unknown) => {
    const r = await fetch(`${BASE3}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    let parsed: { error?: string } | null = null;
    try {
      parsed = (await r.json()) as { error?: string };
    } catch {
      /* non-JSON body */
    }
    return { status: r.status, body: parsed, retryAfter: r.headers.get("retry-after") };
  };

  before(async () => {
    tmp3 = mkdtempSync(join(tmpdir(), "megaboa-rl-"));
    child3 = spawn(process.execPath, [tsxCli, "server/index.ts"], {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: String(PORT3),
        STORE_PATH: join(tmp3, "store.json"),
        NODE_ENV: "test",
        // Tiny budget on purpose: 3 attempts per 700 ms window.
        AUTH_RATE_LIMIT_MAX: "3",
        AUTH_RATE_LIMIT_WINDOW_MS: "700",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try {
        up = (await fetch(`${BASE3}/health`)).ok;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    if (!up) throw new Error("rate-limit test server did not start");
  });

  after(() => {
    child3?.kill();
    if (tmp3) rmSync(tmp3, { recursive: true, force: true });
  });

  it("caps shared auth attempts per client with 429 + Retry-After", async () => {
    for (let i = 0; i < 3; i++) {
      const r = await post3("/auth/login", { email: `rl${i}@example.com`, password: "secret123" });
      assert.equal(r.status, 200);
    }
    const blocked = await post3("/auth/login", { email: "rl-blocked@example.com", password: "secret123" });
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.retryAfter) >= 1, `Retry-After missing: ${blocked.retryAfter}`);
    assert.match(String(blocked.body?.error), /too many attempts/i);
    // login, magic-link and verify share one bucket — other routes do not
    assert.equal((await post3("/auth/magic-link", { email: "probe@example.com" })).status, 429);
    assert.equal((await fetch(`${BASE3}/health`)).status, 200);
  });

  it("forgets expired attempts once the window rolls over", async () => {
    await new Promise((r) => setTimeout(r, 800)); // window was 700 ms
    const r = await post3("/auth/login", { email: "rl-after-window@example.com", password: "secret123" });
    assert.equal(r.status, 200);
  });
});

/* ============================ session lifetime (public hosting) */

describe("session lifetime (public hosting)", () => {
  // A fourth server instance with a 1.5 s session TTL, to prove expiry
  // and sliding renewal without waiting a week.
  const PORT4 = 5202;
  const BASE4 = `http://127.0.0.1:${PORT4}/api`;
  let child4: ChildProcess | null = null;
  let tmp4 = "";

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const call4 = async (path: string, tok: string, opts: { method?: string; body?: unknown } = {}) => {
    const r = await fetch(`${BASE4}${path}`, {
      method: opts.method ?? "GET",
      headers: {
        "content-type": "application/json",
        ...(tok ? { authorization: `Bearer ${tok}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    // Keep non-JSON bodies (Express 500 pages carry the stack under
    // NODE_ENV=test) so a failed assert shows the real error, not null.
    const text = await r.text();
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = { _raw: text.slice(0, 400) };
    }
    return { status: r.status, body };
  };

  const login4 = async (email: string): Promise<string> => {
    const r = await call4("/auth/login", "", { method: "POST", body: { email, password: "secret123" } });
    assert.equal(r.status, 200);
    return (r.body as { token: string }).token;
  };

  before(async () => {
    tmp4 = mkdtempSync(join(tmpdir(), "megaboa-ttl-"));
    child4 = spawn(process.execPath, [tsxCli, "server/index.ts"], {
      cwd: ROOT,
      env: {
        ...process.env,
        PORT: String(PORT4),
        STORE_PATH: join(tmp4, "store.json"),
        NODE_ENV: "test",
        SESSION_TTL_MS: "1500", // tiny on purpose: 1.5 s sessions
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let up = false;
    for (let i = 0; i < 60 && !up; i++) {
      try {
        up = (await fetch(`${BASE4}/health`)).ok;
      } catch {
        await sleep(200);
      }
    }
    if (!up) throw new Error("session-ttl test server did not start");
  });

  after(() => {
    child4?.kill();
    if (tmp4) rmSync(tmp4, { recursive: true, force: true });
  });

  it("expires an idle session once the TTL passes", async () => {
    const tok = await login4("idle@example.com");
    assert.equal((await call4("/auth/session", tok)).status, 200);
    await sleep(1600); // TTL 1500 ms, untouched since login
    assert.equal((await call4("/auth/session", tok)).status, 401);
    // the guard on a protected route rejects the dead token too
    assert.equal((await call4("/businesses", tok)).status, 401);
  });

  it("slides the expiry forward while the session stays active", async () => {
    const tok = await login4("active@example.com");
    await sleep(800);
    assert.equal((await call4("/auth/session", tok)).status, 200); // renews at t=800 -> expires t=2300
    await sleep(900); // t=1700 — already past the ORIGINAL expiry (t=1500)
    assert.equal((await call4("/auth/session", tok)).status, 200); // alive only because it slid
    await sleep(1600); // idle past the renewed expiry (t=3300 > 3200)
    assert.equal((await call4("/auth/session", tok)).status, 401);
  });
});

/* ==================== auth events + logout-all (main server) */

describe("auth events + logout-all", () => {
  // Runs on the main test server (:5199) with default settings.
  const authed = async (path: string, tok: string, opts: { method?: string; body?: unknown } = {}) => {
    const r = await fetch(`${BASE}${path}`, {
      method: opts.method ?? "GET",
      headers: {
        "content-type": "application/json",
        ...(tok ? { authorization: `Bearer ${tok}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    // Keep non-JSON bodies (Express 500 pages carry the stack under
    // NODE_ENV=test) so a failed assert shows the real error, not null.
    const text = await r.text();
    let body: unknown = null;
    try {
      body = JSON.parse(text);
    } catch {
      body = { _raw: text.slice(0, 400) };
    }
    return { status: r.status, body };
  };

  const loginAs = async (email: string): Promise<string> => {
    const r = await authed("/auth/login", "", { method: "POST", body: { email, password: "secret123" } });
    assert.equal(r.status, 200);
    return (r.body as { token: string }).token;
  };

  let t1 = "";
  let t2 = "";
  let tOther = "";

  it("records sign-ins and magic links per account", async () => {
    t1 = await loginAs("multi@example.com");
    t2 = await loginAs("multi@example.com");
    tOther = await loginAs("solo@example.com");
    await authed("/auth/magic-link", "", { method: "POST", body: { email: "multi@example.com" } });

    const events = await authed("/auth/events", t1);
    assert.equal(events.status, 200);
    const list = events.body as { email: string; action: string }[];
    assert.ok(list.filter((e) => e.action === "login").length >= 2, "both sign-ins logged");
    assert.ok(list.some((e) => e.action === "magic_link_requested"), "magic link request logged");

    // The trail is scoped to the caller's account — no cross-account leakage.
    const other = await authed("/auth/events", tOther);
    const otherList = other.body as { email: string }[];
    assert.ok(otherList.length > 0);
    assert.ok(otherList.every((e) => e.email === "solo@example.com"), "only own events visible");

    // ...and it requires a session.
    assert.equal((await authed("/auth/events", "")).status, 401);
  });

  it("logout-all revokes every session for that account only", async () => {
    const out = await authed("/auth/logout-all", t1, { method: "POST" });
    assert.equal(out.status, 200);
    assert.deepEqual(out.body, { ok: true, revoked: 2 });

    // Both "devices" are dead...
    assert.equal((await authed("/auth/session", t1)).status, 401);
    assert.equal((await authed("/auth/session", t2)).status, 401);
    // ...while the other account keeps its session.
    assert.equal((await authed("/auth/session", tOther)).status, 200);

    // The account can sign back in, and the trail shows the revocation.
    const t3 = await loginAs("multi@example.com");
    const events = await authed("/auth/events", t3);
    const list = events.body as { action: string; detail?: string }[];
    assert.ok(
      list.some((e) => e.action === "logout_all" && /2 session/.test(e.detail ?? "")),
      "logout_all recorded with the revoked count",
    );
  });
});
