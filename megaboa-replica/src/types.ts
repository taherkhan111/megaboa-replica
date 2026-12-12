export type ReviewSource = "Google" | "Facebook" | "Private Feedback";

export interface Review {
  id: string;
  reviewerName: string;
  source: ReviewSource;
  rating: number;
  maxRating: 5 | 10;
  text: string;
  date: string;
  replied: boolean;
  reply?: string;
  hiddenFromWidgets: boolean;
  employee?: string;
}

export interface Business {
  id: string;
  name: string;
  category: string;
  googleAccount: string;
  locations: string[];
}

export interface Session {
  email: string;
  /** Bearer token issued by the API (server/index.ts). */
  token?: string;
}

/** One entry of the account auth trail (Settings → History → Account activity). */
export interface AuthEvent {
  id: string;
  email: string;
  action: "login" | "magic_link_requested" | "magic_link_login" | "logout" | "logout_all";
  at: string;
  detail?: string;
}

export interface SentimentReport {
  summary: string;
  whatsGoingWell: string[];
  areasToImprove: string[];
  actionPlan: { horizon: string; task: string; priority: "Low" | "Medium" | "High" }[];
  updatedAt: string;
}

/* ---------- Phase 2: engagement engine ---------- */

export type Channel = "SMS" | "Email" | "WhatsApp" | "Telegram";

export interface Contact {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addedAt: string;
  tags: string[];
  serviceDate?: string;
}

export interface Template {
  id: string;
  name: string;
  channel: Channel;
  status: "Active" | "Pending";
  subject: string;
  body: string;
  date: string;
}

export interface CampaignDrip {
  every: number;
  unit: "minutes" | "hours" | "days";
  spanDays: number;
}

export interface Campaign {
  id: string;
  name: string;
  channel: Channel;
  status: "Draft" | "Scheduled" | "Sending" | "Completed";
  listType: "not_contacted" | "all" | "contacted";
  contactCount: number;
  delivered: number;
  date: string;
  templateId: string;
  drip?: CampaignDrip;
}

export interface QuickRequest {
  id: string;
  recipientNames: string[];
  templateName: string;
  channel: Channel;
  status: "Sent" | "Delivered" | "Scheduled";
  date: string;
}

export interface ReviewLinkSettings {
  shortUrl: string;
  ratingThreshold: number;
  disableBranding: boolean;
  aiSuggestion: boolean;
  requireConsent: boolean;
}

/* ---------- Phase 2B: widgets, employees, opt-in ---------- */

export interface Employee {
  id: string;
  name: string;
  aliases: string[];
  role: string;
  active: boolean;
  visits: number;
  attributedReviews: number;
  joinedAt: string;
}

export type WidgetType = "carousel" | "grid" | "popup" | "badge";

export interface WidgetSettings {
  type: WidgetType;
  sources: string[];
  minRating: number;
  reviewType: "All" | "Public" | "Video Testimonials";
  showLeaveReview: boolean;
  disableBranding: boolean;
}

export interface OptInSettings {
  shortUrl: string;
  title: string;
  subtitle: string;
  buttonText: string;
  thankYouText: string;
  requirePhone: boolean;
  requireEmail: boolean;
  disableBranding: boolean;
  redirectReviewLink: boolean;
}

/* ---------- Phase 3: visibility ---------- */

export interface RankPoint {
  /** grid coords 0..size-1 */
  x: number;
  y: number;
  /** search position; 0 = your business pin */
  pos: number;
}

export interface RankSnapshot {
  month: string; // "2026-11"
  keyword: string;
  radius: number; // km
  points: RankPoint[];
  avgPosition: number;
}

export interface GbpInfo {
  businessName: string;
  description: string;
  primaryCategory: string;
  phoneNumber: string;
  country: string;
  postalCode: string;
  region: string;
  locality: string;
  addressLines: string;
  websiteUri: string;
}

export interface GbpService {
  id: string;
  displayName: string;
  description: string;
  price: string;
  pricingType: "No Price" | "Free" | "Fixed";
}

export interface GbpBooking {
  id: string;
  bookingUrl: string;
  actionType: string;
  isPreferred: boolean;
}

export interface GbpPhoto {
  id: string;
  category: string;
  emoji: string;
  addedAt: string;
}

export interface DayHours {
  day: string;
  closed: boolean;
  open: string;
  close: string;
}

export interface SpecialHour {
  id: string;
  date: string;
  closed: boolean;
  open: string;
  close: string;
}

export interface GbpProfile {
  info: GbpInfo;
  hours: DayHours[];
  specialHours: SpecialHour[];
  services: GbpService[];
  bookings: GbpBooking[];
  photos: GbpPhoto[];
}

export interface WebsiteSection {
  id: string;
  key: string;
  label: string;
  visible: boolean;
}

export interface WebsiteSettings {
  template: "modern" | "elegant" | "social";
  theme: string;
  subdomain: string;
  indexingEnabled: boolean;
  customDomain: string;
  domainVerified: boolean;
  metaTitle: string;
  metaDescription: string;
  customHead: string;
  sections: WebsiteSection[];
  published: boolean;
}

export type SocialPlatform = "Facebook" | "Instagram" | "Google";
export type SocialPostType = "Post" | "Reel" | "Story" | "Carousel";
export type SocialStatus = "Draft" | "Scheduled" | "Published" | "Failed";

export interface SocialPost {
  id: string;
  type: SocialPostType;
  platforms: SocialPlatform[];
  description: string;
  mediaEmoji: string;
  status: SocialStatus;
  date: string;
  error?: string;
}

export interface AiCandidate {
  name: string;
  mention: string;
  /** why the model ranked it there */
  reason: string;
  isYou: boolean;
}

export interface AiProviderResult {
  providerId: string;
  providerName: string;
  /** null = you are not in the returned list at all */
  yourRank: number | null;
  candidates: AiCandidate[];
  /** explanation shown in the "Why am I ranked here?" drawer */
  yourReason: string;
  offListReason: string;
}

/* ---------- Phase 4: AI agents & chat ---------- */

export type AgentId = "seo" | "social" | "geo" | "campaigns";

export interface SeoAgentSettings {
  enabled: boolean;
  overrideManual: boolean;
  tone: string;
  length: "Short" | "Normal" | "Long";
  language: string;
  ratingThreshold: number;
  keywords: string[];
  notes: string;
}

export interface SocialAgentSettings {
  enabled: boolean;
  overrideManual: boolean;
  platforms: string[];
  postType: "Post" | "Story" | "Both";
  tone: string;
  length: "Short" | "Normal" | "Long";
  frequency: string;
  language: string;
  ratingThreshold: number;
  notes: string;
}

export interface GeoAgentSettings {
  enabled: boolean;
  autoApprove: boolean;
  shareOnSocial: boolean;
  platforms: string[];
  tone: string;
  length: "Short" | "Normal" | "Long";
  frequency: string;
  language: string;
  ratingThreshold: number;
  imageStyle: "Photorealistic" | "Cartoon" | "3D" | "Pixel Art" | "From library";
  noCover: boolean;
  publishMode: "hosted" | "custom";
  notes: string;
}

export interface CampaignAgentSettings {
  enabled: boolean;
  channels: Channel[];
  listId: string;
  templateId: string;
  trigger: "added_date" | "service_date";
  delayAmount: number;
  delayUnit: "minutes" | "hours" | "days";
}

export interface AgentSettings {
  seo: SeoAgentSettings;
  social: SocialAgentSettings;
  geo: GeoAgentSettings;
  campaigns: CampaignAgentSettings;
}

export interface AgentTopic {
  id: string;
  title: string;
  description: string;
}

export interface AgentArticle {
  id: string;
  title: string;
  description: string;
  status: "Published" | "Pending" | "Hidden";
  date: string;
  sections: { title: string; text: string }[];
}

export interface AgentActivity {
  id: string;
  agent: "seo" | "social" | "geo";
  kind: "reply" | "share" | "article";
  title: string;
  /** review text / caption / article excerpt */
  detail: string;
  /** generated reply / caption / article body summary */
  result: string;
  date: string;
  status: "completed" | "failed";
}

export interface LibraryPhoto {
  id: string;
  src: string;
  used: boolean;
  addedAt: string;
}

export type BulkReplyStatus =
  | "stopped"
  | "pending"
  | "inProgress"
  | "completed"
  | "failed"
  | "completedWithErrors";

export interface BulkReplyJob {
  status: BulkReplyStatus;
  current: number;
  planned: number;
  startedAt?: string;
  endedAt?: string;
}

export type ChatRunState =
  | "queued"
  | "is_thinking"
  | "generating"
  | "waiting_for_tool_approval"
  | "running_tool"
  | "completed"
  | "failed"
  | "cancelled"
  | "interrupted";

export interface ChatToolCall {
  name: string;
  args: Record<string, string | number | boolean>;
  status: "waiting_approval" | "running" | "done" | "denied";
  result?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  images?: string[];
  createdAt: string;
  /** assistant messages only — run-state machine */
  runState?: ChatRunState;
  tool?: ChatToolCall;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

/* ---------- Phase 5: settings ---------- */

export type PlanId = "free" | "bronze" | "silver" | "gold";

export interface PlanFeatures {
  reviews: boolean;
  listing: boolean;
  social: boolean;
  widget: boolean;
  campaigns: boolean;
  website: boolean;
  replyAgent: boolean;
  shareAgent: boolean;
  geoAgent: boolean;
  aiChat: boolean;
  smsChannel: boolean;
  emailChannel: boolean;
  whatsappChannel: boolean;
  billingSection: boolean;
  allowCoupons: boolean;
  disableBranding: boolean;
}

/** Catalog mirrors the real plan metadata captured from the app bundle. */
export interface PlanDef {
  id: PlanId;
  name: string;
  color: string;
  /** USD per location per month */
  price: number;
  locationLimit: number;
  trialDays: number;
  quotas: { sms: number; email: number; whatsapp: number; aiTokens: number };
  features: PlanFeatures;
}

export interface MonthlyUsage {
  sms: number;
  email: number;
  whatsapp: number;
  aiTokens: number;
}

export interface BillingInfo {
  email: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isBusiness: boolean;
  legalName: string;
  taxId: string;
}

export interface BillingState {
  planId: PlanId;
  credits: number;
  coupon: string | null;
}

export interface TeamMember {
  id: string;
  fullName: string;
  email: string;
  role: "Owner" | "Staff";
  language: string;
  locations: string[];
  welcomeEmail: boolean;
  isYou?: boolean;
}

export interface NotificationPrefs {
  events: Record<string, boolean>;
  emails: string[];
  pushEnabled: boolean;
}

export type HistoryStatus =
  | "not_sent"
  | "scheduled"
  | "sent"
  | "delivered"
  | "sending_failed"
  | "delivery_failed"
  | "skipped";

export interface MessageHistoryEntry {
  id: string;
  contactName: string;
  contactMethod: string;
  channel: Channel;
  category: "quick_request" | "reminder" | "campaign" | "private_feedback";
  date: string;
  status: HistoryStatus;
  message: string;
}

export interface AiUsageEntry {
  id: string;
  /** key into the AI usage feature map (settings.history.aiUsageFeature) */
  feature: string;
  date: string;
  tokens: number;
}

export interface AccountProfile {
  fullName: string;
  language: string;
  apiKey: string;
  billingInfo: BillingInfo | null;
}

export interface LocationExtra {
  id: string;
  twoWaySms?: boolean;
  twoWayNumber?: string;
}

export interface IntegrationBucket {
  connected: boolean;
  account?: string;
  url?: string;
}

export interface SmtpConfig {
  host: string;
  port: string;
  username: string;
  fromAddress: string;
}

export interface TwilioConfig {
  accountSid: string;
  phoneNumber: string;
  messagingServiceSid: string;
}

export interface IntegrationState {
  reviewSites: Record<string, IntegrationBucket>;
  social: Record<string, IntegrationBucket>;
  whatsapp: IntegrationBucket | null;
  smtp: SmtpConfig | null;
  twilio: TwilioConfig | null;
}