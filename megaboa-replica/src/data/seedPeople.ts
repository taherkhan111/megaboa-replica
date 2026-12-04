import type { Employee } from "../types";

export const seedEmployees: Employee[] = [
  { id: "e1", name: "Maya Rivera", aliases: ["Maya", "Mae"], role: "Barista Lead", active: true, visits: 142, attributedReviews: 18, joinedAt: "2025-03-10" },
  { id: "e2", name: "Leo Nguyen", aliases: ["Leo"], role: "Barista", active: true, visits: 121, attributedReviews: 14, joinedAt: "2025-06-02" },
  { id: "e3", name: "Jordan Blake", aliases: ["Jordy"], role: "Server", active: true, visits: 98, attributedReviews: 11, joinedAt: "2025-09-15" },
  { id: "e4", name: "Priya Patel", aliases: ["Pri"], role: "Manager", active: true, visits: 110, attributedReviews: 13, joinedAt: "2024-11-01" },
  { id: "e5", name: "Chris Morgan", aliases: ["Chris"], role: "Barista", active: false, visits: 64, attributedReviews: 6, joinedAt: "2025-01-20" },
];

/** Period factors for leaderboard statistics (all-time is the base). */
export const PERIODS = [
  { id: "week", label: "Current Week", factor: 0.22 },
  { id: "lastWeek", label: "Last Week", factor: 0.2 },
  { id: "month", label: "Current Month", factor: 0.45 },
  { id: "all", label: "All Time", factor: 1 },
] as const;

export type PeriodId = (typeof PERIODS)[number]["id"];
