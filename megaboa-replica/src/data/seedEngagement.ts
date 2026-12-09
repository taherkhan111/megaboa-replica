import type { Template } from "../types";

// Contacts, campaigns and quick-request history are intentionally NEVER
// seeded (no fake people) — those lists only fill from real imports/sends.
// The contact-tag vocabulary is likewise derived from real contacts
// (ContactsPage.tsx), so no preset tags exist either.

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
