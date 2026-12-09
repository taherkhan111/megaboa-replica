import { DEMO_BUSINESS_ID, seedReviews } from "../src/data/seed";
import { seedTemplates } from "../src/data/seedEngagement";
import { seedEmployees } from "../src/data/seedPeople";
import { commit, db, save } from "./store";

/** The one canonical demo business — re-exported for the route modules. */
export { DEMO_BUSINESS_ID };

/**
 * First-boot seed for an empty store — OPT-IN via SEED_DEMO=1. When the
 * flag is off (the default) a fresh store boots truly empty: you create
 * your own account and businesses on first run. With the flag on, the
 * demo user gets the two known businesses (ids must match the ones the
 * client gates demo content against) and the canonical Sunny Café reviews.
 */
export function seedIfEmpty(): void {
  if (db().users.length > 0) return;
  if (process.env.SEED_DEMO !== "1") {
    console.log("[seed] empty store — demo seed skipped (set SEED_DEMO=1 to seed the demo account)");
    return;
  }
  commit((store) => {
    store.users.push({ email: "demo@megaboa.com", createdAt: new Date().toISOString() });
    store.businesses.push(
      {
        id: DEMO_BUSINESS_ID,
        ownerId: "demo@megaboa.com",
        name: "Sunny Café",
        category: "Local Business",
        googleAccount: "hello@sunnycafe.com",
        locations: ["Sunny Café — Brooklyn"],
      },
      {
        id: "biz_1795072892139",
        ownerId: "demo@megaboa.com",
        name: "Joe's Pizza",
        category: "Restaurant",
        googleAccount: "hello@sunnycafe.com",
        locations: ["Joe's Pizza — Brooklyn"],
      },
    );
    store.reviews[DEMO_BUSINESS_ID] = structuredClone(seedReviews);
    store.reviews["biz_1795072892139"] = [];
  });
}

/**
 * Phase 2/2B backfill, runs on every boot: businesses created before these
 * phases (or while the server was down) get their template and employee
 * collections initialized — seeded for the demo business, empty for
 * everything else. Contacts, campaigns and quick requests are NEVER seeded
 * (no fake data); widget/opt-in settings are computed defaults on read, so
 * only the list collections need this.
 */
export function seedEngagement(): void {
  const store = db();
  let changed = false;
  for (const biz of store.businesses) {
    if (store.templates[biz.id] === undefined) {
      store.templates[biz.id] = biz.id === DEMO_BUSINESS_ID ? structuredClone(seedTemplates) : [];
      changed = true;
    }
    if (store.employees[biz.id] === undefined) {
      store.employees[biz.id] = biz.id === DEMO_BUSINESS_ID ? structuredClone(seedEmployees) : [];
      changed = true;
    }
  }
  if (changed) save();
}
