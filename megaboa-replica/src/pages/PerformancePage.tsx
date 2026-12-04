import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { useActiveBusiness } from "../store/auth";
import { Spinner } from "../components/ui";
import { apiGetReviews } from "../lib/coreApi";
import { availableKeywords } from "../lib/visibilityApi";
import {
  apiGetCompetitors,
  apiGetGooglePerformance,
  apiGetSentiment,
  reviewScore,
} from "../lib/performanceApi";
import type { Review } from "../types";

type Tab = "reviews" | "sentiment" | "ranking" | "google";

const TABS: { id: Tab; label: string; description: string }[] = [
  {
    id: "reviews",
    label: "Review Statistics",
    description: "Track your review goals, total reviews, and average ratings across all platforms",
  },
  {
    id: "sentiment",
    label: "Sentiment Analysis",
    description: "AI insights into customer sentiment, strengths, and areas to improve",
  },
  {
    id: "ranking",
    label: "Ranking & Competitors",
    description: "Compare your Google Maps ranking against local competitors",
  },
  {
    id: "google",
    label: "Google Performance",
    description: "View last 30 days of Google impressions, actions, and top search keywords",
  },
];

const QUADRANTS = {
  topRight: {
    title: "Market Leader",
    description: "High ratings and many reviews. These businesses dominate the local market.",
  },
  topLeft: {
    title: "Hidden Champions",
    description: "Excellent ratings but fewer reviews. Strong quality with room to grow visibility.",
  },
  bottomLeft: {
    title: "Low Visibility",
    description: "Few reviews and lower ratings. Limited presence and reputation.",
  },
  bottomRight: {
    title: "Reputation Risk",
    description: "Many reviews but lower ratings. High visibility but reputation issues.",
  },
};

const RANK_TIERS = [
  { key: "excellent", label: "Excellent", min: 8, cls: "badge--green", description: "Your business is ranked among the top results, benefiting from excellent visibility and a strong competitive position in local search." },
  { key: "good", label: "Good", min: 6, cls: "badge--blue", description: "Your business is well positioned on the first page, ensuring solid visibility and consistent discoverability for potential customers." },
  { key: "average", label: "Average", min: 4, cls: "badge--brand", description: "Your business is currently visible, but ranked beyond the top positions, with clear opportunities to improve visibility and performance." },
  { key: "poor", label: "Poor", min: 0, cls: "badge--red", description: "Your business currently has limited visibility in search results, with meaningful potential to improve ranking through targeted optimization." },
];

const tierFor = (score: number) => RANK_TIERS.find((t) => score >= t.min) ?? RANK_TIERS[RANK_TIERS.length - 1];

const norm = (r: Review) => (r.maxRating === 10 ? r.rating / 2 : r.rating);
const fmt = (n: number) => (n >= 10000 ? `${(n / 1000).toFixed(1)}K` : n.toLocaleString("en-US"));
const monthName = (d = new Date()) => d.toLocaleString("en-US", { month: "long" });

export default function PerformancePage() {
  const business = useActiveBusiness();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("reviews");

  const { data: reviews = [], isLoading } = useQuery({ queryKey: ["reviews"], queryFn: apiGetReviews });
  const { data: competitors = [] } = useQuery({ queryKey: ["competitors"], queryFn: apiGetCompetitors });
  const { data: gperf } = useQuery({ queryKey: ["googlePerformance"], queryFn: apiGetGooglePerformance });
  const { data: sentiment } = useQuery({ queryKey: ["sentiment"], queryFn: apiGetSentiment });

  const stats = useMemo(() => {
    const publicReviews = reviews.filter((r) => r.source !== "Private Feedback");
    const privateFeedback = reviews.filter((r) => r.source === "Private Feedback");
    const avg =
      publicReviews.length === 0
        ? 0
        : publicReviews.reduce((s, r) => s + norm(r), 0) / publicReviews.length;
    const sum = publicReviews.reduce((s, r) => s + norm(r), 0);
    const target = 4.7;
    // (sum + 5x) / (n + x) >= target  =>  x >= (target*n - sum) / (5 - target)
    const needed = Math.ceil((target * publicReviews.length - sum) / (5 - target));
    const thisMonth = reviews.filter((r) => r.date.slice(0, 7) === new Date().toISOString().slice(0, 7)).length;

    // per-site breakdown (Google / Facebook …)
    const bySite = new Map<string, Review[]>();
    for (const r of publicReviews) {
      const list = bySite.get(r.source) ?? [];
      list.push(r);
      bySite.set(r.source, list);
    }
    const sites = [...bySite.entries()].map(([site, list]) => {
      const siteAvg = list.reduce((s, r) => s + norm(r), 0) / list.length;
      const recommended = Math.round((list.filter((r) => norm(r) >= 4).length / list.length) * 100);
      const gain = list.filter((r) => r.date.slice(0, 7) === new Date().toISOString().slice(0, 7)).length;
      return {
        site,
        reviews: list.length,
        rating: Math.round(siteAvg * 10) / 10,
        recommended,
        trustScore: Math.round(recommended * 0.94),
        gain,
      };
    });

    return {
      publicCount: publicReviews.length,
      privateFeedback,
      avg: Math.round(avg * 10) / 10,
      needed: Number.isFinite(needed) ? Math.max(0, needed) : 3,
      thisMonth,
      sites,
    };
  }, [reviews]);

  const hasReviews = !isLoading && stats.publicCount > 0;
  const active = TABS.find((t) => t.id === tab)!;

  // Review Score Ranking rows: your business merged with the local market.
  const ranked = useMemo(() => {
    const you = {
      name: business?.name ?? "Your business",
      reviews: stats.publicCount,
      rating: stats.avg,
      isYou: true,
    };
    return [
      ...competitors.map((c) => ({ ...c, isYou: false })),
      you,
    ]
      .map((p) => ({ ...p, score: reviewScore(p.reviews, p.rating) }))
      .sort((a, b) => b.score - a.score);
  }, [competitors, stats.publicCount, stats.avg, business?.name]);

  if (isLoading) return <Spinner label="Loading performance…" />;

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "0.9rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Performance</h1>
          <p className="muted">{active.description}</p>
        </div>
        <div className="row">
          <button className="btn btn--soft btn--sm" onClick={() => navigate("/reputation/link")}>
            Review Link
          </button>
          <button className="btn btn--brand btn--sm" onClick={() => navigate("/reputation/send")}>
            Quick Request
          </button>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((tb) => (
          <button
            key={tb.id}
            className={`tabs__tab ${tab === tb.id ? "is-active" : ""}`}
            onClick={() => setTab(tb.id)}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* ---------------- Review Statistics ---------------- */}
      {tab === "reviews" && (
        !hasReviews ? (
          <EmptyReviews />
        ) : (
          <>
            <div className="grid grid--3" style={{ marginTop: "1.1rem" }}>
              <StatCard
                title="Aggregated Reviews"
                value={String(stats.publicCount)}
                delta={`+${stats.thisMonth} in ${monthName()}`}
              />
              <StatCard
                title="Average Rating"
                value={stats.avg.toFixed(1)}
                delta={`+${stats.thisMonth} in ${monthName()}`}
                stars={stats.avg}
              />
              <StatCard
                title="Private Feedback"
                value={String(stats.privateFeedback.length)}
                delta={stats.privateFeedback.length > 0 ? "Needs your reply" : "All caught up"}
                tone={stats.privateFeedback.length > 0 ? "warn" : undefined}
              />
            </div>

            <div className="grid grid--2" style={{ marginTop: "1rem" }}>
              {stats.sites.map((s) => (
                <div className="card" key={s.site}>
                  <div className="row row--between">
                    <b>{s.site}</b>
                    <span className="badge badge--green">{s.recommended}% recommended</span>
                  </div>
                  <div className="row" style={{ marginTop: "0.6rem", gap: "1.6rem" }}>
                    <Kpi label="Reviews" value={String(s.reviews)} />
                    <Kpi label="Rating" value={`${s.rating} / 5`} />
                    <Kpi label="TrustScore" value={String(s.trustScore)} />
                  </div>
                  <div className="small muted" style={{ marginTop: "0.5rem" }}>
                    +{s.gain} in {monthName()}
                  </div>
                </div>
              ))}

              <div className="card goal">
                <div className="card__title">Next Goal</div>
                <div className="goal__level">{stats.needed > 0 ? "NEXT GOAL" : "GOAL REACHED"}</div>
                <p style={{ fontWeight: 700, fontSize: 16 }}>
                  {stats.needed > 0 ? (
                    <>
                      Achieve a 4.7 rating — you need{" "}
                      <span className="goal__count">{stats.needed}</span> more 5-star reviews
                    </>
                  ) : (
                    "🎉 Goal reached — you're above a 4.7 rating!"
                  )}
                </p>
                <div className="goal__bar">
                  <div className="goal__fill" style={{ width: `${Math.min(100, (stats.avg / 5) * 100)}%` }} />
                </div>
                <div className="row row--between small muted">
                  <span>Current {stats.avg.toFixed(1)}</span>
                  <span>Target 4.7</span>
                </div>
                <button
                  className="btn btn--brand btn--block"
                  style={{ marginTop: "0.8rem" }}
                  onClick={() => navigate("/settings/billing")}
                >
                  Level Up
                </button>
              </div>

              <div className="card">
                <div className="card__title">Feedback Summary</div>
                {stats.privateFeedback.length === 0 ? (
                  <p className="muted">No customer feedback has been collected yet.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                    {stats.privateFeedback.map((f) => (
                      <div key={f.id}>
                        <div className="row row--between">
                          <b className="small">{f.reviewerName}</b>
                          <span className="stars" style={{ fontSize: 12 }}>
                            {"★".repeat(Math.round(norm(f)))}
                            <span className="stars--muted">{"★".repeat(5 - Math.round(norm(f)))}</span>
                          </span>
                        </div>
                        <div className="small muted">
                          {f.text.length > 110 ? `${f.text.slice(0, 110)}…` : f.text}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )
      )}

      {/* ---------------- Sentiment Analysis ---------------- */}
      {tab === "sentiment" && (
        !hasReviews ? (
          <div className="card" style={{ marginTop: "1.1rem", padding: "2.4rem 1.5rem", textAlign: "center" }}>
            <div style={{ fontSize: 34 }}>🤖</div>
            <h2 style={{ margin: "0.5rem 0 0.3rem", fontSize: 20 }}>AI Sentiment Analysis</h2>
            <p className="muted" style={{ maxWidth: 460, margin: "0 auto" }}>
              No customer feedback has been collected yet.
            </p>
          </div>
        ) : !sentiment ? (
          <Spinner label="Loading sentiment…" />
        ) : (
          <div className="grid" style={{ marginTop: "1.1rem" }}>
            <div className="card">
              <div className="row row--between wrap">
                <div className="card__title" style={{ marginBottom: 0 }}>
                  AI Sentiment Analysis · updated {sentiment.updatedAt}
                </div>
                <span className="small muted">Last updated on: {sentiment.updatedAt}</span>
              </div>
              <p style={{ marginTop: "0.7rem" }}>{sentiment.summary}</p>
            </div>
            <div className="grid grid--2">
              <div className="card">
                <div className="card__title" style={{ color: "var(--ds-main-green-dark)" }}>
                  What's Going Well
                </div>
                <ul className="bullets">
                  {sentiment.whatsGoingWell.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
              <div className="card">
                <div className="card__title" style={{ color: "var(--ds-danger)" }}>
                  Areas to Improve
                </div>
                <ul className="bullets">
                  {sentiment.areasToImprove.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="card">
              <div className="card__title">Action Plan</div>
              <table className="ct__table">
                <thead>
                  <tr>
                    <th>Horizon</th>
                    <th>Task</th>
                    <th>Priority</th>
                  </tr>
                </thead>
                <tbody>
                  {sentiment.actionPlan.map((a) => (
                    <tr key={a.task}>
                      <td>{a.horizon}</td>
                      <td>{a.task}</td>
                      <td>
                        <span
                          className={`badge ${
                            a.priority === "High" ? "badge--red" : a.priority === "Medium" ? "badge--blue" : ""
                          }`}
                        >
                          {a.priority}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* ---------------- Ranking & Competitors ---------------- */}
      {tab === "ranking" && (
        <div className="grid" style={{ marginTop: "1.1rem" }}>
          <div className="card">
            <div className="card__title">Competitor Analysis</div>
            <p className="small muted" style={{ marginTop: "-0.3rem" }}>
              This chart compares your reviews and rating with nearby competitors. Businesses in the top-right
              have more reviews, higher ratings, and better visibility for your primary keyword. Click on the
              dots to see each business.
            </p>
            <ScatterChart competitors={competitors} you={hasReviews ? { name: business?.name ?? "You", reviews: stats.publicCount, rating: stats.avg } : null} />
            <div className="row" style={{ gap: "1.2rem", marginTop: "0.6rem" }}>
              <span className="row small" style={{ gap: "0.35rem" }}>
                <span className="dot" style={{ background: "var(--brand)" }} /> You
              </span>
              <span className="row small" style={{ gap: "0.35rem" }}>
                <span className="dot" style={{ background: "#94a3b8" }} /> Competitors
              </span>
            </div>
            <p className="small muted" style={{ marginTop: "0.6rem" }}>
              Businesses positioned higher and further to the right demonstrate stronger overall performance,
              combining higher customer ratings with a greater number of reviews.
            </p>
            <div className="grid grid--2" style={{ marginTop: "0.9rem" }}>
              {[QUADRANTS.topLeft, QUADRANTS.topRight, QUADRANTS.bottomLeft, QUADRANTS.bottomRight].map((q) => (
                <div key={q.title} className="quad">
                  <b className="small">{q.title}</b>
                  <span className="small muted">{q.description}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card__title">Review Score Ranking</div>
            <p className="small muted" style={{ marginTop: "-0.3rem" }}>
              Here you can see your business and your competitors ranked by Review Score, a value from 0 to 10
              based on the number of reviews and the average rating.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.45rem", marginTop: "0.7rem" }}>
              {ranked.map((p, i) => {
                const tier = tierFor(p.score);
                return (
                  <div
                    key={`${p.name}-${i}`}
                    className="row row--between"
                    style={{
                      gap: "0.6rem",
                      padding: "0.5rem 0.7rem",
                      borderRadius: 10,
                      background: p.isYou ? "var(--brand-tint)" : "var(--ds-primary-5)",
                      border: p.isYou ? "1px solid rgba(106,158,46,.4)" : "1px solid transparent",
                    }}
                  >
                    <span className="row small" style={{ gap: "0.6rem", minWidth: 0 }}>
                      <b style={{ width: 22, textAlign: "right", color: "var(--ds-primary-50)" }}>{i + 1}</b>
                      <span style={{ fontWeight: p.isYou ? 700 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {p.name}
                      </span>
                      {p.isYou && <span className="badge badge--brand">You</span>}
                    </span>
                    <span className="row small muted" style={{ gap: "0.9rem", whiteSpace: "nowrap" }}>
                      <span>{p.reviews} Reviews</span>
                      <span>★ {p.rating.toFixed(1)}</span>
                      <span className={`badge ${tier.cls}`} title={tier.description}>
                        {p.score.toFixed(1)}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="grid grid--2" style={{ marginTop: "0.9rem" }}>
              {RANK_TIERS.map((t) => (
                <div key={t.key} className="quad">
                  <b className="small">
                    <span className={`badge ${t.cls}`} style={{ marginRight: "0.4rem" }}>
                      {t.label}
                    </span>
                    {t.min === 8 ? "8–10" : t.min === 6 ? "6–8" : t.min === 4 ? "4–6" : "0–4"}
                  </b>
                  <span className="small muted">{t.description}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card__title">Keyword &amp; Search Area</div>
            <p className="small muted" style={{ marginTop: "-0.3rem" }}>
              These settings define how your visibility on Google Maps is analyzed. The keyword represents the
              search term used by potential customers, while the map radius determines the geographic area
              where your ranking is measured.
            </p>
            <div className="row" style={{ gap: "2.4rem", marginTop: "0.7rem" }}>
              <Kpi label="Search Keyword" value={availableKeywords()[0]} />
              <Kpi label="Map Radius" value="5 km" />
            </div>
            <Link
              to="/visibility/maps-ranking"
              className="btn btn--ghost btn--sm"
              style={{ marginTop: "0.9rem", display: "inline-block" }}
            >
              Configure report settings
            </Link>
          </div>
        </div>
      )}

      {/* ---------------- Google Performance ---------------- */}
      {tab === "google" && (
        !gperf ? (
          <Spinner label="Loading Google performance…" />
        ) : (
          <div className="grid" style={{ marginTop: "1.1rem" }}>
            <div className="grid grid--3">
              <MetricCard title="Search impressions" value={fmt(gperf.searchViews)} delta={gperf.delta.search} />
              <MetricCard title="Maps impressions" value={fmt(gperf.mapsViews)} delta={gperf.delta.maps} />
              <MetricCard title="Website clicks" value={fmt(gperf.websiteClicks)} delta={gperf.delta.website} />
              <MetricCard title="Call clicks" value={fmt(gperf.callClicks)} delta={gperf.delta.calls} />
              <MetricCard title="Direction requests" value={fmt(gperf.directionRequests)} delta={gperf.delta.directions} />
              <MetricCard title="Customer conversations" value={fmt(gperf.conversations)} delta={gperf.delta.conversations} />
            </div>

            <div className="card">
              <div className="row row--between">
                <div className="card__title" style={{ marginBottom: 0 }}>Impressions</div>
                <div className="row" style={{ gap: "1rem" }}>
                  <span className="row small" style={{ gap: "0.35rem" }}>
                    <span className="dot" style={{ background: "var(--brand)" }} /> Search
                  </span>
                  <span className="row small" style={{ gap: "0.35rem" }}>
                    <span className="dot" style={{ background: "var(--brand-tint)", border: "1px solid var(--brand)" }} /> Maps
                  </span>
                </div>
              </div>
              <BarChart daily={gperf.daily} />
              <p className="small muted" style={{ marginTop: "0.4rem" }}>
                Last 30 days of Google Search and Google Maps impressions on your Business Profile.
              </p>
            </div>

            <div className="card">
              <div className="card__title">Top search keywords</div>
              <table className="ct__table">
                <thead>
                  <tr>
                    <th>Keyword</th>
                    <th>Views</th>
                    <th>Avg. position</th>
                  </tr>
                </thead>
                <tbody>
                  {gperf.keywords.map((k) => (
                    <tr key={k.q}>
                      <td>{k.q}</td>
                      <td>{fmt(k.views)}</td>
                      <td>{k.pos.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      <style>{`
        .grid--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .grid--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        @media (max-width: 1000px) { .grid--3 { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 720px) { .grid--2, .grid--3 { grid-template-columns: 1fr; } }
        .stat__value { font-size: 30px; font-weight: 800; letter-spacing: -0.02em; }
        .goal { background: linear-gradient(135deg, #f3f9ea, #fff); border-color: rgba(106,158,46,.35); }
        .goal__level { font-size: 10.5px; font-weight: 800; letter-spacing: .12em; color: var(--brand-dark); margin-bottom: .35rem; }
        .goal__count { background: var(--ds-primary-100); color: var(--brand-dark); border-radius: 4px; padding: 0 .35rem; }
        .goal__bar { height: 8px; background: var(--ds-primary-5); border-radius: 99px; overflow: hidden; margin-top: .8rem; }
        .goal__fill { height: 100%; background: linear-gradient(90deg, var(--brand), var(--ds-main-green)); border-radius: 99px; transition: width .4s; }
        .bullets { margin: 0; padding-left: 1.1rem; display: flex; flex-direction: column; gap: .4rem; font-size: 14px; }
        .dot { width: 10px; height: 10px; border-radius: 99px; display: inline-block; }
        .quad { border: 1px solid var(--ds-main-border); border-radius: 10px; padding: .6rem .75rem; display: flex; flex-direction: column; gap: .2rem; }
      `}</style>
    </div>
  );
}

/* ---------------- shared bits ---------------- */

function EmptyReviews() {
  return (
    <div className="card" style={{ marginTop: "1.1rem", padding: "2.6rem 1.5rem", textAlign: "center" }}>
      <div style={{ fontSize: 34 }}>⭐</div>
      <h2 style={{ margin: "0.5rem 0 0.3rem", fontSize: 20 }}>No Reviews Yet</h2>
      <p className="muted" style={{ maxWidth: 460, margin: "0 auto" }}>
        Reviews will appear here once available.
      </p>
      <div className="row" style={{ justifyContent: "center", marginTop: "1.1rem", gap: "0.6rem" }}>
        <Link to="/reputation/link" className="btn btn--brand">
          Set up your Review Link
        </Link>
        <Link to="/reviews" className="btn btn--soft">
          Go to Reviews
        </Link>
      </div>
    </div>
  );
}

function StatCard({ title, value, delta, stars, tone }: {
  title: string; value: string; delta: string; stars?: number; tone?: "warn";
}) {
  return (
    <div className="card">
      <div className="card__title">{title}</div>
      <div className="row row--between">
        <span className="stat__value" style={tone === "warn" ? { color: "var(--ds-warning)" } : undefined}>
          {value}
        </span>
        <span className={`badge ${tone === "warn" ? "" : "badge--green"}`}>{delta}</span>
      </div>
      {stars !== undefined && stars > 0 && (
        <div className="stars" style={{ marginTop: ".3rem" }}>
          {"★".repeat(Math.round(stars))}
          <span className="stars--muted">{"★".repeat(5 - Math.round(stars))}</span>
        </div>
      )}
    </div>
  );
}

function MetricCard({ title, value, delta }: { title: string; value: string; delta: number }) {
  return (
    <div className="card">
      <div className="card__title">{title}</div>
      <div className="row row--between">
        <span className="stat__value">{value}</span>
        <span className={`badge ${delta >= 0 ? "badge--green" : "badge--red"}`}>
          {delta >= 0 ? "+" : ""}
          {delta}%
        </span>
      </div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="muted small">{label}</div>
      <div style={{ fontSize: 18, fontWeight: 800 }}>{value}</div>
    </div>
  );
}

/* ---------------- competitor scatter ---------------- */

function ScatterChart({
  competitors,
  you,
}: {
  competitors: { name: string; reviews: number; rating: number }[];
  you: { name: string; reviews: number; rating: number } | null;
}) {
  const W = 640, H = 360;
  const m = { l: 46, r: 18, t: 18, b: 44 };
  const points = you ? [...competitors, you] : competitors;
  const maxRev = Math.max(...points.map((p) => p.reviews), 10);
  const xMax = Math.max(50, Math.ceil(maxRev / 50) * 50);
  const minRating = Math.min(...points.map((p) => p.rating), 5);
  const yMin = Math.max(1, Math.min(3, Math.floor(minRating)));
  const yMax = 5;
  const xSplit = xMax / 2;
  const ySplit = yMin < 4.3 && yMax > 4.3 ? 4.3 : (yMin + yMax) / 2;

  const sx = (v: number) => m.l + (v / xMax) * (W - m.l - m.r);
  const sy = (v: number) => m.t + ((yMax - v) / (yMax - yMin)) * (H - m.t - m.b);
  const vx = sx(xSplit);
  const hy = sy(ySplit);

  const xTicks = [0, xMax / 2, xMax];
  const yTicks = [...new Set([yMin, Number(ySplit.toFixed(1)), yMax])].sort((a, b) => a - b);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", marginTop: "0.7rem" }} role="img"
      aria-label="Competitor analysis scatter chart">
      {/* quadrant tints */}
      <rect x={m.l} y={m.t} width={vx - m.l} height={hy - m.t} fill="rgba(59,130,246,.05)" />
      <rect x={vx} y={m.t} width={W - m.r - vx} height={hy - m.t} fill="rgba(51,176,116,.07)" />
      <rect x={m.l} y={hy} width={vx - m.l} height={H - m.b - hy} fill="rgba(148,163,184,.08)" />
      <rect x={vx} y={hy} width={W - m.r - vx} height={H - m.b - hy} fill="rgba(245,158,11,.07)" />

      {/* quadrant dividers */}
      <line x1={vx} y1={m.t} x2={vx} y2={H - m.b} stroke="#cbd5e1" strokeDasharray="4 4" />
      <line x1={m.l} y1={hy} x2={W - m.r} y2={hy} stroke="#cbd5e1" strokeDasharray="4 4" />

      {/* axes */}
      <line x1={m.l} y1={H - m.b} x2={W - m.r} y2={H - m.b} stroke="#94a3b8" />
      <line x1={m.l} y1={m.t} x2={m.l} y2={H - m.b} stroke="#94a3b8" />

      {/* quadrant labels */}
      <text x={m.l + 8} y={m.t + 14} fontSize="10" fontWeight="700" fill="#64748b" letterSpacing="0.06em">
        HIDDEN CHAMPIONS
      </text>
      <text x={W - m.r - 8} y={m.t + 14} fontSize="10" fontWeight="700" fill="#64748b" letterSpacing="0.06em" textAnchor="end">
        MARKET LEADER
      </text>
      <text x={m.l + 8} y={H - m.b - 8} fontSize="10" fontWeight="700" fill="#94a3b8" letterSpacing="0.06em">
        LOW VISIBILITY
      </text>
      <text x={W - m.r - 8} y={H - m.b - 8} fontSize="10" fontWeight="700" fill="#94a3b8" letterSpacing="0.06em" textAnchor="end">
        REPUTATION RISK
      </text>

      {/* tick labels */}
      {xTicks.map((t) => (
        <text key={`x${t}`} x={sx(t)} y={H - m.b + 16} fontSize="10" fill="#64748b" textAnchor="middle">
          {t}
        </text>
      ))}
      {yTicks.map((t) => (
        <text key={`y${t}`} x={m.l - 8} y={sy(t) + 3} fontSize="10" fill="#64748b" textAnchor="end">
          {t}
        </text>
      ))}
      <text x={(m.l + W - m.r) / 2} y={H - 8} fontSize="11" fill="#475569" textAnchor="middle" fontWeight="600">
        Number of Reviews
      </text>
      <text
        x={14} y={(m.t + H - m.b) / 2} fontSize="11" fill="#475569" textAnchor="middle" fontWeight="600"
        transform={`rotate(-90 14 ${(m.t + H - m.b) / 2})`}
      >
        Average Rating
      </text>

      {/* competitor dots */}
      {competitors.map((c) => (
        <circle key={c.name} cx={sx(c.reviews)} cy={sy(c.rating)} r="7" fill="#94a3b8" fillOpacity="0.9">
          <title>{`${c.name} — ${c.reviews} Reviews · ★ ${c.rating.toFixed(1)} · Review Score ${reviewScore(c.reviews, c.rating).toFixed(1)}`}</title>
        </circle>
      ))}

      {/* your dot */}
      {you && (
        <circle cx={sx(you.reviews)} cy={sy(you.rating)} r="9" fill="var(--brand)" stroke="#fff" strokeWidth="2.5">
          <title>{`${you.name} — ${you.reviews} Reviews · ★ ${you.rating.toFixed(1)} · Review Score ${reviewScore(you.reviews, you.rating).toFixed(1)}`}</title>
        </circle>
      )}
    </svg>
  );
}

/* ---------------- 30-day stacked bars ---------------- */

function BarChart({ daily }: { daily: { date: string; search: number; maps: number }[] }) {
  const W = 640, H = 240;
  const m = { l: 44, r: 12, t: 14, b: 34 };
  const max = Math.max(...daily.map((d) => d.search + d.maps), 1);
  const yMax = Math.ceil(max / 50) * 50;
  const plotW = W - m.l - m.r;
  const plotH = H - m.t - m.b;
  const bw = plotW / daily.length;
  const y = (v: number) => m.t + plotH - (v / yMax) * plotH;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", marginTop: "0.5rem" }} role="img"
      aria-label="Daily Google impressions, last 30 days">
      {[0, yMax / 2, yMax].map((t) => (
        <g key={t}>
          <line x1={m.l} y1={y(t)} x2={W - m.r} y2={y(t)} stroke="#e2e8f0" />
          <text x={m.l - 8} y={y(t) + 3} fontSize="10" fill="#64748b" textAnchor="end">
            {t >= 1000 ? `${(t / 1000).toFixed(t % 1000 === 0 ? 0 : 1)}K` : t}
          </text>
        </g>
      ))}
      {daily.map((d, i) => {
        const x = m.l + i * bw;
        const searchH = (d.search / yMax) * plotH;
        const mapsH = (d.maps / yMax) * plotH;
        const barW = Math.max(2, bw - 3);
        return (
          <g key={`${d.date}-${i}`}>
            <title>{`${d.date} — Search ${d.search} · Maps ${d.maps}`}</title>
            <rect x={x + 1.5} y={y(d.search)} width={barW} height={searchH} fill="var(--brand)" rx="1.5" />
            <rect x={x + 1.5} y={y(d.search + d.maps)} width={barW} height={mapsH} fill="var(--brand-tint)" stroke="var(--brand)" strokeWidth="0.75" rx="1.5" />
            {i % 5 === 0 && (
              <text x={x + bw / 2} y={H - m.b + 16} fontSize="9.5" fill="#64748b" textAnchor="middle">
                {d.date}
              </text>
            )}
          </g>
        );
      })}
      <line x1={m.l} y1={m.t + plotH} x2={W - m.r} y2={m.t + plotH} stroke="#94a3b8" />
    </svg>
  );
}
