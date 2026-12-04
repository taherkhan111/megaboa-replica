import type {
  AgentActivity,
  AgentArticle,
  AgentSettings,
  AgentTopic,
  Conversation,
  LibraryPhoto,
} from "../types";

/**
 * Phase 4 demo seeds — agent settings, GEO topics/articles, activity feed,
 * cover library and the starter chat conversation. Server-owned now
 * (server/routes/agents.ts): the demo business gets these on read, every
 * other business starts neutral.
 */

/** Neutral settings any new business starts with. */
export const neutralAgentSettings: AgentSettings = {
  seo: {
    enabled: false,
    overrideManual: false,
    tone: "friendly",
    length: "Normal",
    language: "English",
    ratingThreshold: 3,
    keywords: [],
    notes: "",
  },
  social: {
    enabled: false,
    overrideManual: false,
    platforms: ["Facebook"],
    postType: "Post",
    tone: "friendly",
    length: "Normal",
    frequency: "7d",
    language: "English",
    ratingThreshold: 5,
    notes: "",
  },
  geo: {
    enabled: false,
    autoApprove: false,
    shareOnSocial: false,
    platforms: ["Facebook"],
    tone: "informative",
    length: "Normal",
    frequency: "7d",
    language: "English",
    ratingThreshold: 4,
    imageStyle: "Photorealistic",
    noCover: false,
    publishMode: "hosted",
    notes: "",
  },
  campaigns: {
    enabled: false,
    channels: ["Email"],
    listId: "",
    templateId: "",
    trigger: "added_date",
    delayAmount: 1,
    delayUnit: "days",
  },
};

/** Demo business boots with its agents configured (mirrors the real demo). */
export const demoAgentSettings: AgentSettings = {
  ...neutralAgentSettings,
  seo: { ...neutralAgentSettings.seo, enabled: true, keywords: ["coffee", "service"] },
  social: { ...neutralAgentSettings.social, enabled: true },
  geo: { ...neutralAgentSettings.geo, enabled: true, autoApprove: true },
};

export const seedTopics: AgentTopic[] = [
  {
    id: "tp1",
    title: "Best coffee in Brooklyn",
    description: "Why locals keep choosing us for their morning cup — beans, baristas and the neighborhood.",
  },
  {
    id: "tp2",
    title: "Meet the team behind the counter",
    description: "Short profiles of the baristas and bakers who make the cafe what it is.",
  },
  {
    id: "tp3",
    title: "From bean to cup: our sourcing",
    description: "Where our coffee comes from, how it's roasted and why it tastes the way it does.",
  },
  {
    id: "tp4",
    title: "Hosting events at the cafe",
    description: "Workshops, tastings and private bookings — what we offer and how to book.",
  },
];

export const seedArticles: AgentArticle[] = [
  {
    id: "ar1",
    title: "Why the almond croissant sells out before noon",
    description: "A look at the pastry that became the cafe's most-requested morning treat.",
    status: "Published",
    date: "2026-11-12",
    sections: [
      {
        title: "A morning ritual",
        text: "Every day shortly after opening, the first tray of almond croissants disappears. Regulars know to arrive early — and the team knows to bake extra on weekends.",
      },
      {
        title: "What makes it different",
        text: "Frangipane made in-house, almonds toasted the same morning and a slow proof overnight give the croissant its signature crackle.",
      },
    ],
  },
  {
    id: "ar2",
    title: "How our baristas choose your beans",
    description: "The simple questions we ask before recommending a roast.",
    status: "Pending",
    date: "2026-11-15",
    sections: [
      {
        title: "It starts with a question",
        text: "Do you drink it black, with milk, or as something sweeter? The answer points us to one of three house roasts.",
      },
    ],
  },
];

export const seedActivities: AgentActivity[] = [
  {
    id: "ac1",
    agent: "seo",
    kind: "reply",
    title: "SEO Agent Reply",
    detail: "Best brunch in the neighborhood! The avocado toast and cold brew were perfect.",
    result:
      "Thank you so much, Sofia! We loved having you — see you next weekend 🥑",
    date: "2026-11-14T11:02:00",
    status: "completed",
  },
  {
    id: "ac2",
    agent: "social",
    kind: "share",
    title: "Social Agent Caption",
    detail: "The loyalty card finally paid off and the pastries are unreal. Highly recommend the almond croissant.",
    result:
      "Croissant o'clock 🥐 The almond croissant that Daniel can't stop talking about — fresh from the oven every morning. #SunnyCafe #Brooklyn",
    date: "2026-11-13T09:30:00",
    status: "completed",
  },
  {
    id: "ac3",
    agent: "geo",
    kind: "article",
    title: "GEO Agent Article",
    detail: "Why the almond croissant sells out before noon",
    result: "Published on sunny-cafe.megaboa.site/blog",
    date: "2026-11-12T16:45:00",
    status: "completed",
  },
  {
    id: "ac4",
    agent: "seo",
    kind: "reply",
    title: "SEO Agent Reply",
    detail: "Great coffee and cozy atmosphere. Only downside was the wait time for a table on Sunday.",
    result:
      "Thanks James! Sundays are our busiest day — we're adding extra seating this month to keep the wait short. See you soon ☕",
    date: "2026-11-12T15:40:00",
    status: "completed",
  },
  {
    id: "ac5",
    agent: "social",
    kind: "share",
    title: "Social Agent Caption",
    detail: "Ordered catering for our office and everything arrived hot and on time.",
    result:
      "Office lunch, handled 🥪 Emily's team went with the mini sandwich platter — catering orders welcome, just give us 24 hours. #SunnyCafe",
    date: "2026-11-11T12:15:00",
    status: "completed",
  },
];

function svgPhoto(from: string, to: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="512" height="512" fill="url(#g)"/><text x="256" y="300" font-size="200" text-anchor="middle">${glyph}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const seedLibrary: LibraryPhoto[] = [
  { id: "lp1", src: svgPhoto("#f7e3c4", "#c98a3d", "🥐"), used: true, addedAt: "2026-11-01" },
  { id: "lp2", src: svgPhoto("#d9e8cf", "#6a9e2e", "☕"), used: true, addedAt: "2026-11-03" },
  { id: "lp3", src: svgPhoto("#e8dff5", "#7b5ea7", "🌿"), used: false, addedAt: "2026-11-08" },
];

export const seedConversations: Conversation[] = [
  {
    id: "cv1",
    title: "Google post for Saturday's event",
    updatedAt: "2026-11-15T10:12:00",
    messages: [
      {
        id: "m1",
        role: "user",
        text: "Write a Google post for this Saturday's latte art throwdown.",
        createdAt: "2026-11-15T10:10:00",
      },
      {
        id: "m2",
        role: "assistant",
        text: "Here's a draft for your Google Business Profile:\n\n🎨 Latte Art Throwdown — Saturday 2pm!\n\nThink you can pour the best rosetta in Brooklyn? Compete, spectate or just sip — everyone's welcome. Sign-ups at the counter, prizes for the top three.\n\nWant me to adjust the tone or add a call to action?",
        createdAt: "2026-11-15T10:10:30",
        runState: "completed",
      },
      {
        id: "m3",
        role: "user",
        text: "Perfect — publish it as a Post.",
        createdAt: "2026-11-15T10:11:30",
      },
      {
        id: "m4",
        role: "assistant",
        text: "Published to Google ✓ The post is live on your profile and will expire in 7 days, as Google posts do.",
        createdAt: "2026-11-15T10:12:00",
        runState: "completed",
        tool: {
          name: "publish_google_post",
          args: { type: "Event", expires_days: 7 },
          status: "done",
          result: "Published",
        },
      },
    ],
  },
];
