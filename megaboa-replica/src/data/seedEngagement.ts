import type { Campaign, Contact, QuickRequest, Template } from "../types";

export const seedTags = [
  { name: "VIP", color: "#6a9e2e", count: 3 },
  { name: "Newsletter", color: "#2f7cd1", count: 6 },
  { name: "Catering", color: "#e0a800", count: 2 },
  { name: "Regular", color: "#33b074", count: 5 },
];

/**
 * Contacts intentionally start EMPTY — no demo/fake people.
 * Real contacts are added later (CSV import or the public opt-in page).
 */
export const seedContacts: Contact[] = [];

export const seedTemplates: Template[] = [
  {
    id: "t1",
    name: "Post-Visit SMS",
    channel: "SMS",
    status: "Active",
    subject: "",
    body: "Hi {Name}! Thanks for visiting Sunny Café. We'd love to hear about your experience: {Review Link} — Reply STOP to opt out: {Opt-Out Link}",
    date: "2026-11-02",
  },
  {
    id: "t2",
    name: "Review Invitation Email",
    channel: "Email",
    status: "Active",
    subject: "How was your visit at {Location Name}?",
    body: "Hi {Name},\n\nThank you for choosing {Location Name}! It would mean the world to us if you could share your experience in a quick review: {Review Link}\n\nThanks again,\nThe Sunny Café team",
    date: "2026-10-28",
  },
  {
    id: "t3",
    name: "WhatsApp Follow-up",
    channel: "WhatsApp",
    status: "Pending",
    subject: "",
    body: "Hello {Name}! 👋 Thank you for stopping by. Mind leaving us a quick review? It takes 30 seconds: {Review Link}",
    date: "2026-11-08",
  },
];

/**
 * No seeded campaigns or quick-request history — they would reference demo
 * contacts. Both lists start empty and only fill up from what you actually send.
 */
export const seedCampaigns: Campaign[] = [];

export const seedQuickRequests: QuickRequest[] = [];
