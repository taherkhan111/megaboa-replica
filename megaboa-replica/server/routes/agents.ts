import { Router } from "express";
import type {
  AgentActivity,
  AgentArticle,
  AgentSettings,
  AgentTopic,
  BulkReplyJob,
  Conversation,
  LibraryPhoto,
} from "../../src/types";
import {
  demoAgentSettings,
  neutralAgentSettings,
  seedActivities,
  seedArticles,
  seedConversations,
  seedLibrary,
  seedTopics,
} from "../../src/data/seedAgents";
import { commit, db, save } from "../store";
import { DEMO_BUSINESS_ID } from "../seed";
import { requireAuth } from "./auth";
import { generateAiReply, ownedBusiness, requireBusinessId } from "./util";

/**
 * Phase 4 — AI agents (SEO / Social / GEO / Auto Campaigns), the activity
 * feed, cover library, bulk reply and the deterministic chat planner.
 * Mounted at /api (register after the specific prefixes in index.ts).
 *
 * Saved state wins; otherwise the demo business gets its seed content and
 * every other business starts neutral — same semantics as the old
 * localStorage mock.
 */

export const agentsRouter = Router();
agentsRouter.use(requireAuth);

const EMPTY_JOB: BulkReplyJob = { status: "stopped", current: 0, planned: 0 };

/** Saved list, else the demo seed (demo only) or []. */
function listFor<T>(saved: T[] | undefined, seed: T[], bizId: string): T[] {
  if (saved) return saved;
  return bizId === DEMO_BUSINESS_ID ? structuredClone(seed) : [];
}

/* ---------------- agent settings ---------------- */

agentsRouter.get("/agent-settings", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  const saved = db().agentSettings[biz.id];
  if (saved) {
    // Merge each section over the neutral defaults so a partial stored
    // object can never leave a section undefined (as the mock did).
    return res.json({
      seo: { ...neutralAgentSettings.seo, ...saved.seo },
      social: { ...neutralAgentSettings.social, ...saved.social },
      geo: { ...neutralAgentSettings.geo, ...saved.geo },
      campaigns: { ...neutralAgentSettings.campaigns, ...saved.campaigns },
    });
  }
  res.json(biz.id === DEMO_BUSINESS_ID ? structuredClone(demoAgentSettings) : structuredClone(neutralAgentSettings));
});

agentsRouter.put("/agent-settings", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; settings?: AgentSettings };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const settings = body.settings;
  if (!settings || typeof settings !== "object") return res.status(400).json({ error: "settings is required." });
  commit((store) => {
    store.agentSettings[bizId] = settings;
  });
  res.json(settings);
});

/* ---------------- topics (GEO) ---------------- */

agentsRouter.get("/topics", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(listFor(db().agentTopics[bizId], seedTopics, bizId));
});

agentsRouter.post("/topics", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; topic?: AgentTopic };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const topic = body.topic;
  if (!topic?.id) return res.status(400).json({ error: "topic.id is required." });
  const list = listFor(db().agentTopics[bizId], seedTopics, bizId);
  const idx = list.findIndex((t) => t.id === topic.id);
  if (idx >= 0) list[idx] = topic;
  else list.push(topic);
  commit((store) => {
    store.agentTopics[bizId] = list;
  });
  res.json(list);
});

agentsRouter.delete("/topics/:id", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const list = listFor(db().agentTopics[bizId], seedTopics, bizId).filter((t) => t.id !== req.params.id);
  commit((store) => {
    store.agentTopics[bizId] = list;
  });
  res.json(list);
});

agentsRouter.post("/topics/:id/move", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; dir?: number };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const list = listFor(db().agentTopics[bizId], seedTopics, bizId);
  const idx = list.findIndex((t) => t.id === req.params.id);
  const dir = body.dir === -1 ? -1 : 1;
  const next = idx + dir;
  if (idx >= 0 && next >= 0 && next < list.length) {
    [list[idx], list[next]] = [list[next], list[idx]];
    commit((store) => {
      store.agentTopics[bizId] = list;
    });
  }
  res.json(list);
});

/* ---------------- articles (GEO) ---------------- */

agentsRouter.get("/articles", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(listFor(db().agentArticles[bizId], seedArticles, bizId));
});

agentsRouter.post("/articles", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; article?: AgentArticle };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const article = body.article;
  if (!article?.id) return res.status(400).json({ error: "article.id is required." });
  const list = listFor(db().agentArticles[bizId], seedArticles, bizId);
  const idx = list.findIndex((a) => a.id === article.id);
  if (idx >= 0) list[idx] = article;
  else list.unshift(article);
  commit((store) => {
    store.agentArticles[bizId] = list;
  });
  res.json(list);
});

agentsRouter.delete("/articles/:id", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const list = listFor(db().agentArticles[bizId], seedArticles, bizId).filter((a) => a.id !== req.params.id);
  commit((store) => {
    store.agentArticles[bizId] = list;
  });
  res.json(list);
});

/* ---------------- activities feed (read-only) ---------------- */

agentsRouter.get("/activities", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(listFor(db().agentActivities[bizId], seedActivities, bizId));
});

/* ---------------- library (GEO covers) ---------------- */

agentsRouter.get("/library", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(listFor(db().agentLibrary[bizId], seedLibrary, bizId));
});

agentsRouter.post("/library", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; photo?: LibraryPhoto };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const photo = body.photo;
  if (!photo?.id) return res.status(400).json({ error: "photo.id is required." });
  const list = listFor(db().agentLibrary[bizId], seedLibrary, bizId);
  list.unshift(photo);
  commit((store) => {
    store.agentLibrary[bizId] = list;
  });
  res.json(list);
});

agentsRouter.delete("/library/:id", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const list = listFor(db().agentLibrary[bizId], seedLibrary, bizId).filter((p) => p.id !== req.params.id);
  commit((store) => {
    store.agentLibrary[bizId] = list;
  });
  res.json(list);
});

/* ---------------- bulk reply (SEO Agent) ---------------- */

agentsRouter.get("/bulk-reply", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(db().bulkReply[bizId] ?? EMPTY_JOB);
});

agentsRouter.post("/bulk-reply/start", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  // Google safe rate limit: max 5 replies per day — computed from the
  // server's own review list (same source the client read before).
  const eligible = (db().reviews[bizId] ?? []).filter((r) => !r.replied && r.source === "Google");
  const planned = Math.min(5, eligible.length);
  const job: BulkReplyJob = {
    status: planned > 0 ? "inProgress" : "completed",
    current: 0,
    planned,
    startedAt: new Date().toISOString(),
    endedAt: planned > 0 ? undefined : new Date().toISOString(),
  };
  commit((store) => {
    store.bulkReply[bizId] = job;
  });
  res.json(job);
});

agentsRouter.post("/bulk-reply/stop", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const job: BulkReplyJob = {
    ...(db().bulkReply[bizId] ?? EMPTY_JOB),
    status: "stopped",
    endedAt: new Date().toISOString(),
  };
  commit((store) => {
    store.bulkReply[bizId] = job;
  });
  res.json(job);
});

/**
 * Advance the bulk-reply job by one review: replies with the AI generator
 * and records an activity in the feed. Reads fresh state internally so a
 * stale `current` can never double-reply or skip a review.
 */
agentsRouter.post("/bulk-reply/tick", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string };
  const bizId = body.businessId ?? "";
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  const store = db();
  const job = store.bulkReply[bizId] ?? EMPTY_JOB;
  const eligible = (store.reviews[bizId] ?? []).filter((r) => !r.replied && r.source === "Google");
  const idx = job.current;
  if (idx < job.planned && eligible.length > 0) {
    const review = eligible[0];
    const reply = generateAiReply(review, biz.name);
    review.reply = reply;
    review.replied = true;
    const activity: AgentActivity = {
      id: `ac_${Date.now()}`,
      agent: "seo",
      kind: "reply",
      title: "SEO Agent Reply",
      detail: review.text || "This review has no text.",
      result: reply,
      date: new Date().toISOString(),
      status: "completed",
    };
    const activities = listFor(store.agentActivities[bizId], seedActivities, bizId);
    activities.unshift(activity);
    store.agentActivities[bizId] = activities;
  }
  const nextCurrent = Math.min(idx + 1, job.planned);
  // Finish early once nothing eligible remains (fewer than planned unreplied).
  const done = nextCurrent >= job.planned || eligible.length === 0;
  const next: BulkReplyJob = {
    ...job,
    current: nextCurrent,
    status: done ? "completed" : "inProgress",
    endedAt: done ? new Date().toISOString() : undefined,
  };
  store.bulkReply[bizId] = next;
  save();
  res.json({ job: next });
});

agentsRouter.post("/bulk-reply/reset", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  commit((store) => {
    store.bulkReply[bizId] = EMPTY_JOB;
  });
  res.json(EMPTY_JOB);
});

/* ---------------- chat ---------------- */

agentsRouter.get("/conversations", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(listFor(db().chatConversations[bizId], seedConversations, bizId));
});

agentsRouter.post("/conversations", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; conversation?: Conversation };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const conversation = body.conversation;
  if (!conversation?.id) return res.status(400).json({ error: "conversation.id is required." });
  const list = listFor(db().chatConversations[bizId], seedConversations, bizId);
  const idx = list.findIndex((c) => c.id === conversation.id);
  if (idx >= 0) list[idx] = conversation;
  else list.unshift(conversation);
  list.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  commit((store) => {
    store.chatConversations[bizId] = list;
  });
  res.json(list);
});

agentsRouter.delete("/conversations/:id", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const list = listFor(db().chatConversations[bizId], seedConversations, bizId).filter((c) => c.id !== req.params.id);
  commit((store) => {
    store.chatConversations[bizId] = list;
  });
  res.json(list);
});

/* ---------------- deterministic chat planner ---------------- */

interface ChatPlanResponse {
  text: string;
  tool?: { name: string; args: Record<string, string | number | boolean>; resultText: string };
}

/**
 * Deterministic intent router standing in for the LLM. Reads live business
 * data so answers feel real and proposes tool calls (with approval) for
 * actions that change state — mirroring the real run-state machine. The
 * client attaches the tool's side effect after the plan returns.
 */
agentsRouter.post("/chat/plan", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; text?: string };
  const bizId = body.businessId ?? "";
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  const text = String(body.text ?? "").toLowerCase();
  const name = biz.name;

  // --- tool: bulk reply to unreplied reviews ---
  if (/\b(reply|respond)\b.*\b(review|reviews)\b|\bbulk\b/.test(text)) {
    return res.json({
      text: `I can reply to your unreplied Google reviews with AI-generated responses (max 5 per day, per Google's rate limits). Approve the tool call below to start.`,
      tool: {
        name: "bulk_reply_reviews",
        args: { max_per_day: 5, source: "Google" },
        resultText:
          "Bulk reply process started — I'll work through your unreplied Google reviews (up to 5 today) and show progress in the SEO Agent → Bulk Reply tab.",
      },
    } satisfies ChatPlanResponse);
  }

  // --- tool: share best review to social ---
  if (/\b(share|post|publish)\b.*\b(review|social|facebook|instagram)\b/.test(text)) {
    return res.json({
      text: `I can share one of your best reviews to your connected social pages with an AI-written caption. Approve the tool call to publish it.`,
      tool: {
        name: "share_review_to_social",
        args: { platforms: "Facebook, Instagram", min_rating: 5 },
        resultText: `Done — shared to Facebook and Instagram with a fresh caption. You'll find it in Social → Posts.`,
      },
    } satisfies ChatPlanResponse);
  }

  // --- tool: write a blog article ---
  if (/\b(blog|article)\b/.test(text)) {
    return res.json({
      text: `I can draft a blog article for your site based on your topics and reviews. Approve the tool call and I'll add it to the GEO Agent queue.`,
      tool: {
        name: "generate_blog_article",
        args: { auto_approve: false, cover: "Photorealistic" },
        resultText:
          "Article drafted and queued as Pending — review it in the GEO Agent → Publish tab, then approve to send it live.",
      },
    } satisfies ChatPlanResponse);
  }

  // --- read-only answer: review stats (no tool approval needed) ---
  if (/\b(how many|stats|statistics|summary|rating|reviews)\b/.test(text)) {
    const reviews = db().reviews[bizId] ?? [];
    const avg = reviews.length
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : "—";
    const unreplied = reviews.filter((r) => !r.replied).length;
    return res.json({
      text: `Here's where ${name} stands right now:\n\n• ${reviews.length} reviews · average ${avg}★\n• ${unreplied} still awaiting a reply\n\nWant me to reply to the unanswered ones, or dig into a specific platform?`,
    } satisfies ChatPlanResponse);
  }

  // --- plain answer ---
  res.json({
    text: `I'm the ${name} AI assistant. I can help you reply to reviews, share your best reviews on social, draft blog articles, and check your reputation stats. Try asking me to "reply to my reviews" or "how many reviews do I have?"`,
  } satisfies ChatPlanResponse);
});
