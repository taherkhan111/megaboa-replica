import { Router } from "express";
import type { Business, GbpProfile, SocialPost, WebsiteSettings } from "../../src/types";
import { buildAiRanking, buildRankSnapshot } from "../../src/lib/rankData";
import { commit, db } from "../store";
import { DEMO_BUSINESS_ID } from "../seed";
import { requireAuth } from "./auth";
import { ownedBusiness, requireBusinessId, slugify } from "./util";

/**
 * Phase 3 visibility —
 *   GET /rank-analysis · GET /ai-ranking   (stateless, from src/lib/rankData)
 *   GET/PUT /gbp                           (saved profile or per-business default)
 *   GET/PUT /website                       (saved settings or per-business default)
 *   GET/POST /social-posts · DELETE /:id    (user content, never seeded)
 * Mounted at /api — register AFTER the specific prefixes in index.ts.
 */

export const visibilityRouter = Router();
visibilityRouter.use(requireAuth);

/* ---------------- maps rank grid ---------------- */

visibilityRouter.get("/rank-analysis", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  const keyword = typeof req.query.keyword === "string" ? req.query.keyword : "";
  const radius = Number(req.query.radius) || 1;
  const month = typeof req.query.month === "string" ? req.query.month : "";
  res.json(buildRankSnapshot(keyword, radius, month));
});

/* ---------------- AI ranking ---------------- */

visibilityRouter.get("/ai-ranking", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  const keyword = typeof req.query.keyword === "string" ? req.query.keyword : "";
  const radius = Number(req.query.radius) || 1;
  res.json(buildAiRanking(biz.name, biz.category || "local business", keyword, radius));
});

/* ---------------- Google Business Profile ---------------- */

/** The demo business's original profile (same object the mock defaulted to). */
const DEMO_GBP: GbpProfile = {
  info: {
    businessName: "Sunny Café",
    description:
      "Neighborhood café serving single-origin espresso, fresh pastries and light all-day plates. Warm, dog-friendly space with free Wi-Fi.",
    primaryCategory: "Coffee shop",
    phoneNumber: "+1 718 555 0142",
    country: "United States",
    postalCode: "11201",
    region: "NY",
    locality: "Brooklyn",
    addressLines: "142 Atlantic Ave, Brooklyn, NY 11201",
    websiteUri: "https://sunnycafe.co",
  },
  hours: [
    { day: "Monday", closed: false, open: "07:00", close: "18:00" },
    { day: "Tuesday", closed: false, open: "07:00", close: "18:00" },
    { day: "Wednesday", closed: false, open: "07:00", close: "18:00" },
    { day: "Thursday", closed: false, open: "07:00", close: "18:00" },
    { day: "Friday", closed: false, open: "07:00", close: "19:00" },
    { day: "Saturday", closed: false, open: "08:00", close: "19:00" },
    { day: "Sunday", closed: false, open: "08:00", close: "16:00" },
  ],
  specialHours: [{ id: "sh1", date: "2026-12-25", closed: true, open: "00:00", close: "00:00" }],
  services: [
    { id: "s1", displayName: "Espresso Bar", description: "Single-origin shots, flat whites, cold brew.", price: "", pricingType: "No Price" },
    { id: "s2", displayName: "Pastry Counter", description: "Croissants, cookies and seasonal tarts baked daily.", price: "", pricingType: "No Price" },
    { id: "s3", displayName: "Catering", description: "Coffee carts and pastry boxes for events.", price: "120", pricingType: "Fixed" },
  ],
  bookings: [
    { id: "b1", bookingUrl: "https://sunnycafe.co/table", actionType: "Dining Reservation", isPreferred: true },
    { id: "b2", bookingUrl: "https://sunnycafe.co/catering", actionType: "Online Appointment", isPreferred: false },
  ],
  photos: [
    { id: "p1", category: "Cover", emoji: "🌇", addedAt: "2026-11-01" },
    { id: "p2", category: "Food & drink", emoji: "☕", addedAt: "2026-10-28" },
    { id: "p3", category: "Interior", emoji: "🪑", addedAt: "2026-10-22" },
    { id: "p4", category: "Exterior", emoji: "🏪", addedAt: "2026-10-20" },
    { id: "p5", category: "Menu", emoji: "📋", addedAt: "2026-10-15" },
    { id: "p6", category: "Team", emoji: "👨‍🍳", addedAt: "2026-10-12" },
  ],
};

/** Fresh profile for any other business — skeleton from its own record. */
function defaultGbp(biz: Business): GbpProfile {
  return {
    info: {
      businessName: biz.name,
      description: "",
      primaryCategory: biz.category ?? "",
      phoneNumber: "",
      country: "United States",
      postalCode: "",
      region: "",
      locality: "",
      addressLines: "",
      websiteUri: "",
    },
    hours: [
      { day: "Monday", closed: false, open: "09:00", close: "17:00" },
      { day: "Tuesday", closed: false, open: "09:00", close: "17:00" },
      { day: "Wednesday", closed: false, open: "09:00", close: "17:00" },
      { day: "Thursday", closed: false, open: "09:00", close: "17:00" },
      { day: "Friday", closed: false, open: "09:00", close: "17:00" },
      { day: "Saturday", closed: true, open: "00:00", close: "00:00" },
      { day: "Sunday", closed: true, open: "00:00", close: "00:00" },
    ],
    specialHours: [],
    services: [],
    bookings: [],
    photos: [],
  };
}

visibilityRouter.get("/gbp", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  const saved = db().gbp[biz.id];
  res.json(saved ?? (biz.id === DEMO_BUSINESS_ID ? structuredClone(DEMO_GBP) : defaultGbp(biz)));
});

visibilityRouter.put("/gbp", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; profile?: GbpProfile };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const profile = body.profile;
  if (!profile || typeof profile !== "object") return res.status(400).json({ error: "profile is required." });
  commit((store) => {
    store.gbp[bizId] = profile;
  });
  res.json(profile);
});

/* ---------------- website builder ---------------- */

const SECTION_DEFS = [
  { key: "navigation", label: "Top bar" },
  { key: "header", label: "Cover" },
  { key: "actions", label: "Action buttons" },
  { key: "photos", label: "Photos" },
  { key: "services", label: "Services" },
  { key: "reviews", label: "Reviews" },
  { key: "hours", label: "Hours" },
  { key: "map", label: "Map" },
  { key: "faq", label: "Questions" },
  { key: "contact", label: "Contact form" },
  { key: "blog", label: "Blog" },
  { key: "footer", label: "Footer" },
];

function buildSections(): WebsiteSettings["sections"] {
  // Blog is the only hidden-by-default section (index > 0 → not visible).
  return SECTION_DEFS.map((s, i) => ({
    id: `sec_${s.key}`,
    key: s.key,
    label: s.label,
    visible: !(s.key === "blog" && i > 0),
  }));
}

function defaultWebsite(biz: Business, isDemo: boolean): WebsiteSettings {
  return {
    template: "modern",
    theme: "olive",
    subdomain: slugify(biz.name),
    indexingEnabled: true,
    customDomain: "",
    domainVerified: false,
    metaTitle: isDemo
      ? "Sunny Café — Coffee shop in Brooklyn, NY"
      : `${biz.name} — ${biz.category || "Local Business"}`,
    metaDescription: isDemo
      ? "Neighborhood café serving single-origin espresso, fresh pastries and light all-day plates on Atlantic Ave, Brooklyn. Open daily."
      : `Official website of ${biz.name}. ${biz.category || "Local Business"} serving our local community — opening hours, contact details and more.`,
    customHead: "",
    sections: buildSections(),
    published: isDemo,
  };
}

visibilityRouter.get("/website", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  const biz = ownedBusiness(email, bizId);
  if (!biz) return res.status(404).json({ error: "Business not found." });
  const saved = db().website[biz.id];
  res.json(saved ?? defaultWebsite(biz, biz.id === DEMO_BUSINESS_ID));
});

visibilityRouter.put("/website", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; settings?: WebsiteSettings };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const settings = body.settings;
  if (!settings || typeof settings !== "object") return res.status(400).json({ error: "settings is required." });
  commit((store) => {
    store.website[bizId] = settings;
  });
  res.json(settings);
});

/* ---------------- social publishing ---------------- */

visibilityRouter.get("/social-posts", (req, res) => {
  const email = res.locals.email as string;
  const bizId = requireBusinessId(email, req, res);
  if (!bizId) return;
  res.json(db().socialPosts[bizId] ?? []);
});

visibilityRouter.post("/social-posts", (req, res) => {
  const email = res.locals.email as string;
  const body = (req.body ?? {}) as { businessId?: string; post?: SocialPost };
  const bizId = body.businessId ?? "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  const post = body.post;
  if (!post?.id) return res.status(400).json({ error: "post.id is required." });
  commit((store) => {
    const list = (store.socialPosts[bizId] ??= []);
    const i = list.findIndex((p) => p.id === post.id);
    if (i >= 0) list[i] = post;
    else list.unshift(post);
  });
  res.json(db().socialPosts[bizId]);
});

visibilityRouter.delete("/social-posts/:id", (req, res) => {
  const email = res.locals.email as string;
  const bizId = typeof req.query.businessId === "string" ? req.query.businessId : "";
  if (!ownedBusiness(email, bizId)) return res.status(404).json({ error: "Business not found." });
  commit((store) => {
    store.socialPosts[bizId] = (store.socialPosts[bizId] ?? []).filter((p) => p.id !== req.params.id);
  });
  res.json(db().socialPosts[bizId]);
});
