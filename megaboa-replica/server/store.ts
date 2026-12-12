import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type {
  AccountProfile,
  AiUsageEntry,
  AgentActivity,
  AgentArticle,
  AgentSettings,
  AgentTopic,
  AuthEvent,
  BillingState,
  Business,
  BulkReplyJob,
  Campaign,
  Contact,
  Conversation,
  Employee,
  GbpProfile,
  IntegrationState,
  LibraryPhoto,
  LocationExtra,
  MessageHistoryEntry,
  MonthlyUsage,
  NotificationPrefs,
  OptInSettings,
  QuickRequest,
  Review,
  ReviewLinkSettings,
  SocialPost,
  TeamMember,
  Template,
  WebsiteSettings,
  WidgetSettings,
} from "../src/types";

/**
 * Tiny JSON-file store for the replica API — Phase 1 (auth, businesses,
 * reviews) + Phase 2 (contacts, templates, campaigns, quick requests,
 * review link) + Phase 2B (employees, widget settings, opt-in settings)
 * + Phase 3 (GBP profile, website settings, social posts)
 * + Phase 4 (agent settings, topics, articles, activities, library,
 * bulk reply, conversations) + Phase 5 (usage, billing, account, team,
 * notifications, history, integrations, location extras).
 * One file, synchronous writes (atomic rename) — plenty for a replica.
 */

export interface UserRecord {
  email: string;
  createdAt: string;
}

export interface SessionRecord {
  token: string;
  email: string;
  createdAt: string;
  /** Sliding expiry (ISO) — enforced in sessionEmail(), renewed on activity. */
  expiresAt: string;
}

export interface MagicLinkRecord {
  token: string;
  email: string;
  createdAt: string;
}

interface StoreData {
  users: UserRecord[];
  sessions: SessionRecord[];
  magicLinks: MagicLinkRecord[];
  /** account-wide auth trail shown in Settings → History (per-user filter) */
  authEvents: AuthEvent[];
  businesses: (Business & { ownerId: string })[];
  /** businessId -> reviews */
  reviews: Record<string, Review[]>;
  /** businessId -> engagement collections (Phase 2) */
  contacts: Record<string, Contact[]>;
  templates: Record<string, Template[]>;
  campaigns: Record<string, Campaign[]>;
  quickRequests: Record<string, QuickRequest[]>;
  /** businessId -> saved review-link settings (defaults are computed on read) */
  reviewLinks: Record<string, ReviewLinkSettings>;
  /** businessId -> people collections (Phase 2B) */
  employees: Record<string, Employee[]>;
  /** businessId -> saved widget settings (defaults are computed on read) */
  widget: Record<string, WidgetSettings>;
  /** businessId -> saved opt-in page settings (defaults are computed on read) */
  optin: Record<string, OptInSettings>;
  /** businessId -> opt-in submissions audit (newest first) */
  optinSubmissions: Record<string, { id: string; at: string }[]>;
  /** businessId -> saved Google Business Profile (defaults computed on read) */
  gbp: Record<string, GbpProfile>;
  /** businessId -> saved website settings (defaults computed on read) */
  website: Record<string, WebsiteSettings>;
  /** businessId -> social posts (user content, never seeded) */
  socialPosts: Record<string, SocialPost[]>;
  /** businessId -> AI agent data (Phase 4; seeds computed on read for the demo) */
  agentSettings: Record<string, AgentSettings>;
  agentTopics: Record<string, AgentTopic[]>;
  agentArticles: Record<string, AgentArticle[]>;
  agentActivities: Record<string, AgentActivity[]>;
  agentLibrary: Record<string, LibraryPhoto[]>;
  /** businessId -> bulk-reply job state */
  bulkReply: Record<string, BulkReplyJob>;
  /** businessId -> chat conversations (newest first) */
  chatConversations: Record<string, Conversation[]>;
  /** Phase 5 — businessId -> monthly channel usage */
  limits: Record<string, MonthlyUsage>;
  /** businessId -> plan/credits/coupon state */
  billing: Record<string, BillingState>;
  /** businessId -> staff team members (owner row derived on read) */
  team: Record<string, TeamMember[]>;
  /** businessId -> account profile (API key persisted on first read) */
  account: Record<string, AccountProfile>;
  /** businessId -> notification preferences */
  notifications: Record<string, NotificationPrefs>;
  /** businessId -> message + AI usage history */
  history: Record<string, { messages: MessageHistoryEntry[]; ai: AiUsageEntry[] }>;
  /** businessId -> connected review sites / social / smtp / twilio */
  integrations: Record<string, IntegrationState>;
  /** businessId -> per-location extras keyed by location name */
  locationsEx: Record<string, Record<string, LocationExtra>>;
}

const HERE = dirname(fileURLToPath(import.meta.url));
// STORE_PATH lets the test suite point at a throwaway file so runs never
// touch the canonical store.json.
const DATA_FILE = process.env.STORE_PATH || join(HERE, "data", "store.json");

/** A brand-new, fully empty store (fresh object each call — never share references). */
function fresh(): StoreData {
  return {
    users: [],
    sessions: [],
    magicLinks: [],
    authEvents: [],
    businesses: [],
    reviews: {},
    contacts: {},
    templates: {},
    campaigns: {},
    quickRequests: {},
    reviewLinks: {},
    employees: {},
    widget: {},
    optin: {},
    optinSubmissions: {},
    gbp: {},
    website: {},
    socialPosts: {},
    agentSettings: {},
    agentTopics: {},
    agentArticles: {},
    agentActivities: {},
    agentLibrary: {},
    bulkReply: {},
    chatConversations: {},
    limits: {},
    billing: {},
    team: {},
    account: {},
    notifications: {},
    history: {},
    integrations: {},
    locationsEx: {},
  };
}

let cache: StoreData | null = null;

function load(): StoreData {
  if (cache) return cache;
  if (existsSync(DATA_FILE)) {
    try {
      // Deep defaults first so fields added in later phases never alias a
      // shared module-level object, then overlay whatever the file has.
      cache = { ...fresh(), ...(JSON.parse(readFileSync(DATA_FILE, "utf8")) as Partial<StoreData>) };
      return cache;
    } catch {
      /* corrupt file — fall through to a fresh store */
    }
  }
  cache = fresh();
  return cache;
}

/** Persist the current store to disk (atomic-ish: write temp, then rename). */
export function save(): void {
  if (!cache) return;
  mkdirSync(dirname(DATA_FILE), { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(cache, null, 2), "utf8");
  renameSync(tmp, DATA_FILE);
}

export function db(): StoreData {
  return load();
}

/** Absolute path of the backing JSON file (backup tooling needs it). */
export function storeFile(): string {
  return DATA_FILE;
}

/** Replace the whole store with a restored snapshot (deep-merges fresh defaults). */
export function replaceStore(data: Partial<StoreData>): void {
  cache = { ...fresh(), ...data };
  save();
}

/** Run `mutate` against the store, then persist. */
export function commit(mutate: (store: StoreData) => void): void {
  mutate(load());
  save();
}
