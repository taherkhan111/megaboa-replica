import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useActiveBusiness } from "../store/auth";
import { Spinner, useToast } from "../components/ui";
import { apiGetReviews } from "../lib/coreApi";
import { apiGetActivities } from "../lib/agentApi";
import { siteStats, resultsSinceJoining } from "../data/seed";
import { apiGetSentiment } from "../lib/performanceApi";

type Tab = "reviews" | "sentiment" | "ranking" | "google";

const TABS: { id: Tab; label: string }[] = [
  { id: "reviews", label: "Review Statistics" },
  { id: "sentiment", label: "Sentiment Analysis" },
  { id: "ranking", label: "Ranking & Competitors" },
  { id: "google", label: "Google Performance" },
];

export default function HomePage() {
  const business = useActiveBusiness();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("reviews");

  const { data: reviews = [], isLoading } = useQuery({ queryKey: ["reviews"], queryFn: apiGetReviews });
  const { data: activities = [] } = useQuery({ queryKey: ["agentActivities"], queryFn: apiGetActivities });
  const { data: sentiment } = useQuery({ queryKey: ["sentiment"], queryFn: apiGetSentiment });
  const recentActivity = activities.slice(0, 4);

  const stats = useMemo(() => {
    const publicReviews = reviews.filter((r) => r.source !== "Private Feedback");
    const privateFeedback = reviews.length - publicReviews.length;
    const avg =
      publicReviews.length === 0
        ? 0
        : publicReviews.reduce((sum, r) => sum + (r.maxRating === 10 ? r.rating / 2 : r.rating), 0) /
          publicReviews.length;
    const fiveStar = publicReviews.filter((r) => (r.maxRating === 10 ? r.rating >= 9 : r.rating === 5)).length;
    const target = 4.7;
    const sum = publicReviews.reduce((s, r) => s + (r.maxRating === 10 ? r.rating / 2 : r.rating), 0);
    // (sum + 5x) / (n + x) >= target  =>  x >= (target*n - sum) / (5 - target)
    const needed = Math.ceil((target * publicReviews.length - sum) / (5 - target));
    return { total: reviews.length, avg: avg.toFixed(1), privateFeedback, fiveStar, needed: Number.isFinite(needed) ? Math.max(0, needed) : 3 };
  }, [reviews]);

  function exportCsv() {
    const header = [
      "ID", "Reviewer", "Source", "Rating", "Max Rating", "Date", "Replied",
      "Reply", "Hidden From Widgets", "Text", "Employee",
      "Business", "Location", "Month", "Platform", "Sentiment",
    ];
    const rows = reviews.map((r) =>
      [r.id, r.reviewerName, r.source, r.rating, r.maxRating, r.date, String(r.replied),
       r.reply ?? "", String(r.hiddenFromWidgets), r.text.replace(/\s+/g, " "), r.employee ?? "",
       business?.name ?? "", business?.locations[0] ?? "", r.date.slice(0, 7), r.source, r.rating >= 4 ? "Positive" : r.rating === 3 ? "Neutral" : "Negative",
      ].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","),
    );
    const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "megaboa-reviews.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Exported CSV");
  }

  // New businesses (and demo businesses with every review removed) show an
  // empty state instead of the demo statistics, sentiment and ranking tabs.
  if (!isLoading && reviews.length === 0) {
    return (
      <div>
        <div className="row row--between wrap" style={{ marginBottom: "1.1rem" }}>
          <div>
            <h1 style={{ fontSize: 26 }}>Welcome back, {business?.name ?? ""} 👋</h1>
            <p className="muted">Here's how your reputation is performing this month.</p>
          </div>
        </div>

        <div className="card" style={{ padding: "2.6rem 1.5rem", textAlign: "center" }}>
          <div style={{ fontSize: 34 }}>⭐</div>
          <h2 style={{ margin: "0.5rem 0 0.3rem", fontSize: 20 }}>No reviews yet</h2>
          <p className="muted" style={{ maxWidth: 480, margin: "0 auto" }}>
            Once customers review {business?.name ?? "your business"}, their feedback will show up
            here — along with reply suggestions, sentiment analysis and ranking stats.
          </p>
          <div className="row" style={{ justifyContent: "center", marginTop: "1.1rem", gap: "0.6rem" }}>
            <a className="btn btn--brand" href="/reputation/link">Set up your Review Link</a>
            <a className="btn btn--soft" href="/reputation/contacts">Import contacts</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1.1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Welcome back, {business?.name ?? ""} 👋</h1>
          <p className="muted">Here's how your reputation is performing this month.</p>
        </div>
        <div className="row">
          <button className="btn btn--soft btn--sm" onClick={() => toast("Quick Requests — Phase 2")}>Quick Requests</button>
          <button className="btn btn--soft btn--sm" onClick={() => toast("Campaigns — Phase 2")}>Campaigns</button>
          <button className="btn btn--ghost btn--sm" onClick={() => toast("Kiosk Mode — Phase 2")}>Kiosk Mode</button>
        </div>
      </div>

      {/* tabs */}
      <div className="tabs">
        {TABS.map((tb) => (
          <button key={tb.id} className={`tabs__tab ${tab === tb.id ? "is-active" : ""}`} onClick={() => setTab(tb.id)}>
            {tb.label}
          </button>
        ))}
      </div>

      {tab === "reviews" && (
        <>
          <div className="grid grid--3" style={{ marginTop: "1.1rem" }}>
            <StatCard title="Aggregated Reviews" value={isLoading ? "…" : String(stats.total)} delta="+12 in November" />
            <StatCard title="Average Rating" value={isLoading ? "…" : stats.avg} delta="+0.3 in November" stars={Number(stats.avg)} />
            <StatCard title="Private Feedback" value={String(stats.privateFeedback)} delta="Needs your reply" tone="warn" />
          </div>

          <div className="grid grid--2" style={{ marginTop: "1rem" }}>
            {siteStats.map((s) => (
              <div className="card" key={s.site}>
                <div className="row row--between">
                  <b>{s.site}</b>
                  <span className="badge badge--green">{s.recommended}% recommended</span>
                </div>
                <div className="row" style={{ marginTop: "0.6rem", gap: "1.6rem" }}>
                  <Kpi label="Reviews" value={String(s.reviews)} />
                  <Kpi label="Rating" value={`${s.rating} / ${s.maxRating}`} />
                  <Kpi label="TrustScore" value={String(Math.round(s.recommended * 0.94))} />
                </div>
              </div>
            ))}

            <div className="card goal">
              <div className="card__title">Next Goal</div>
              <div className="goal__level">LEVEL 3 · TRUSTED</div>
              <p style={{ fontWeight: 700, fontSize: 16 }}>
                {stats.needed > 0
                  ? `Achieve a 4.7 rating — you need ${stats.needed} more 5-star reviews`
                  : "🎉 Goal reached — you're above a 4.7 rating!"}
              </p>
              <div className="goal__bar">
                <div className="goal__fill" style={{ width: `${Math.min(100, (Number(stats.avg) / 5) * 100)}%` }} />
              </div>
              <div className="row row--between small muted">
                <span>Current {stats.avg}</span>
                <span>Target 4.7 · {stats.fiveStar} five-star reviews</span>
              </div>
              <button
                className="btn btn--brand btn--block"
                style={{ marginTop: "0.8rem" }}
                onClick={() => toast("Keep collecting 5-star reviews to level up 🎉")}
              >
                Level Up
              </button>
            </div>

            <div className="card">
              <div className="card__title">Agent Activity</div>
              <p className="small muted">Your AI agents work in the background — here's what they've done lately.</p>
              {recentActivity.length === 0 ? (
                <div className="row wrap" style={{ marginTop: "0.7rem", gap: "0.5rem" }}>
                  {["seo", "social", "geo"].map((a) => (
                    <Link key={a} to={`/ai-agent/${a}`} className="badge badge--blue" style={{ textDecoration: "none" }}>
                      {a === "seo" ? "SEO" : a === "social" ? "Social" : "GEO"} Agent · configure
                    </Link>
                  ))}
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem", marginTop: "0.7rem" }}>
                  {recentActivity.map((a) => (
                    <Link key={a.id} to={`/ai-agent/${a.agent}`} style={{ textDecoration: "none", color: "inherit" }}>
                      <div className="row" style={{ gap: "0.5rem", alignItems: "flex-start" }}>
                        <span className={`badge ${a.status === "completed" ? "badge--green" : "badge--red"}`}>
                          {a.agent === "seo" ? "SEO" : a.agent === "social" ? "Social" : "GEO"}
                        </span>
                        <span className="small" style={{ flex: 1, minWidth: 0 }}>
                          {a.result.length > 90 ? `${a.result.slice(0, 90)}…` : a.result}
                        </span>
                        <span className="small muted" style={{ whiteSpace: "nowrap" }}>
                          {new Date(a.date).toLocaleDateString()}
                        </span>
                      </div>
                    </Link>
                  ))}
                  <Link to="/ai-agent" className="small" style={{ color: "var(--brand-dark)", fontWeight: 600, textDecoration: "none" }}>
                    View all agent activity →
                  </Link>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {tab === "sentiment" && (
        !sentiment ? (
          <Spinner label="Loading sentiment…" />
        ) : (
        <div className="grid" style={{ marginTop: "1.1rem" }}>
          <div className="card">
            <div className="card__title">AI Sentiment Analysis · updated {sentiment.updatedAt}</div>
            <p>{sentiment.summary}</p>
          </div>
          <div className="grid grid--2">
            <div className="card">
              <div className="card__title" style={{ color: "var(--ds-main-green-dark)" }}>What's Going Well</div>
              <ul className="bullets">
                {sentiment.whatsGoingWell.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
            <div className="card">
              <div className="card__title" style={{ color: "var(--ds-danger)" }}>Areas to Improve</div>
              <ul className="bullets">
                {sentiment.areasToImprove.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
          </div>
          <div className="card">
            <div className="card__title">Action Plan</div>
            <table className="table">
              <thead>
                <tr><th>Horizon</th><th>Task</th><th>Priority</th></tr>
              </thead>
              <tbody>
                {sentiment.actionPlan.map((a) => (
                  <tr key={a.task}>
                    <td>{a.horizon}</td>
                    <td>{a.task}</td>
                    <td>
                      <span className={`badge ${a.priority === "High" ? "badge--red" : a.priority === "Medium" ? "badge--blue" : ""}`}>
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

      {tab === "ranking" && (
        <div className="grid grid--2" style={{ marginTop: "1.1rem" }}>
          <div className="card">
            <div className="card__title">Local Rank Tracker · Maps Ranking</div>
            <div className="placeholderBox">
              <b>Geogrid rank map</b>
              <span className="muted small">Keyword + radius grid showing your Google Maps position (Top 1–3 = 60–70% of clicks).</span>
              <span className="badge badge--brand">Phase 3</span>
            </div>
          </div>
          <div className="card">
            <div className="card__title">Competitor Analysis</div>
            <div className="placeholderBox">
              <b>Scatter: reviews × rating</b>
              <span className="muted small">Quadrants: Market Leader · Hidden Champions · Low Visibility · Reputation Risk.</span>
              <span className="badge badge--brand">Phase 3</span>
            </div>
          </div>
        </div>
      )}

      {tab === "google" && (
        <div className="grid grid--3" style={{ marginTop: "1.1rem" }}>
          <StatCard title="Search Impressions (30d)" value="12.4K" delta="+18%" />
          <StatCard title="Actions (30d)" value="1,318" delta="+9%" />
          <StatCard title="Top Keyword" value="brunch brooklyn" delta="#3 avg position" />
        </div>
      )}

      {/* Your results */}
      <div className="row row--between" style={{ margin: "2rem 0 0.8rem" }}>
        <h2 style={{ fontSize: 19 }}>Your Results since joining</h2>
        <button className="btn btn--ghost btn--sm" onClick={exportCsv}>Export CSV</button>
      </div>
      <div className="grid grid--3">
        {resultsSinceJoining.map((r) => (
          <div className="card" key={r.label}>
            <div className="card__title">{r.label}</div>
            <div className="row row--between">
              <span style={{ fontSize: 26, fontWeight: 800 }}>{r.value}</span>
              <span className="badge badge--green">{r.delta}</span>
            </div>
          </div>
        ))}
      </div>

      <style>{`
        .grid--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .grid--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        @media (max-width: 1000px) { .grid--3 { grid-template-columns: repeat(2, 1fr); } }
        @media (max-width: 720px) { .grid--2, .grid--3 { grid-template-columns: 1fr; } }
        .stat__value { font-size: 30px; font-weight: 800; letter-spacing: -0.02em; }
        .goal { background: linear-gradient(135deg, #f3f9ea, #fff); border-color: rgba(106,158,46,.35); }
        .goal__level { font-size: 10.5px; font-weight: 800; letter-spacing: .12em; color: var(--brand-dark); margin-bottom: .35rem; }
        .goal__bar { height: 8px; background: var(--ds-primary-5); border-radius: 99px; overflow: hidden; margin-top: .8rem; }
        .goal__fill { height: 100%; background: linear-gradient(90deg, var(--brand), var(--ds-main-green)); border-radius: 99px; transition: width .4s; }
        .bullets { margin: 0; padding-left: 1.1rem; display: flex; flex-direction: column; gap: .4rem; font-size: 14px; }
        .table { width: 100%; border-collapse: collapse; font-size: 14px; }
        .table th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--ds-primary-50); padding: .4rem .5rem; border-bottom: 1px solid var(--ds-main-border); }
        .table td { padding: .55rem .5rem; border-bottom: 1px solid var(--ds-primary-5); }
        .placeholderBox { border: 1.5px dashed var(--ds-main-border); border-radius: var(--ds-corners); padding: 1.6rem 1rem; display: flex; flex-direction: column; gap: .4rem; align-items: center; text-align: center; }
      `}</style>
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
        <span className="stat__value" style={tone === "warn" ? { color: "var(--ds-warning)" } : undefined}>{value}</span>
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

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="muted small">{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800 }}>{value}</div>
    </div>
  );
}
