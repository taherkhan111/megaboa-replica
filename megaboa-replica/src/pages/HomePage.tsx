import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useActiveBusiness } from "../store/auth";
import { Spinner, useToast } from "../components/ui";
import { apiGetReviews } from "../lib/coreApi";
import { apiGetActivities } from "../lib/agentApi";
import { searchConsoleStats } from "../lib/visibilityApi";
import { businessSlug } from "../lib/scope";
import { apiGetSentiment } from "../lib/performanceApi";

type Tab = "reviews" | "sentiment" | "ranking" | "google";

// Labels hold translation keys (rendered as t(`home.${label}`)).
const TABS: { id: Tab; label: string }[] = [
  { id: "reviews", label: "tabReviews" },
  { id: "sentiment", label: "tabSentiment" },
  { id: "ranking", label: "tabRanking" },
  { id: "google", label: "tabGoogle" },
];

export default function HomePage() {
  const { t } = useTranslation();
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

  // Per-source cards — derived from the real reviews (no demo stats).
  const thisMonth = new Date().toISOString().slice(0, 7);
  const addedThisMonth = reviews.filter((r) => r.date.slice(0, 7) === thisMonth).length;

  const siteStats = useMemo(() => {
    const groups = new Map<string, typeof reviews>();
    for (const r of reviews) {
      if (r.source === "Private Feedback") continue;
      const list = groups.get(r.source) ?? [];
      list.push(r);
      groups.set(r.source, list);
    }
    return [...groups.entries()].map(([site, list]) => {
      const scores = list.map((r) => (r.maxRating === 10 ? r.rating / 2 : r.rating));
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      const recommended = Math.round((scores.filter((s) => s >= 4).length / scores.length) * 100);
      return { site, reviews: list.length, rating: Math.round(avg * 10) / 10, recommended, maxRating: 5 as const };
    });
  }, [reviews]);

  // "Your results" cards — every figure comes from the real review list.
  const results = useMemo(() => {
    const repliedCount = reviews.filter((r) => r.replied).length;
    const pct = reviews.length === 0 ? 0 : Math.round((repliedCount / reviews.length) * 100);
    return [
      { id: "resultTotalReviews", value: String(reviews.length), delta: t("home.deltaThisMonth", { n: addedThisMonth }) },
      { id: "resultAvgRating", value: stats.avg, delta: stats.fiveStar > 0 ? `${stats.fiveStar}★` : "" },
      { id: "resultReplied", value: `${repliedCount}/${reviews.length}`, delta: `${pct}%` },
    ];
  }, [reviews, stats, addedThisMonth, t]);

  // Deterministic Search Console-style 30-day numbers for this business.
  const sc = searchConsoleStats(businessSlug());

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
    toast(t("home.csvExported"));
  }

  // New businesses (and demo businesses with every review removed) show an
  // empty state instead of the demo statistics, sentiment and ranking tabs.
  if (!isLoading && reviews.length === 0) {
    return (
      <div>
        <div className="row row--between wrap" style={{ marginBottom: "1.1rem" }}>
          <div>
            <h1 style={{ fontSize: 26 }}>{t("home.welcome", { name: business?.name ?? "" })}</h1>
            <p className="muted">{t("home.subtitle")}</p>
          </div>
        </div>

        <div className="card" style={{ padding: "2.6rem 1.5rem", textAlign: "center" }}>
          <div style={{ fontSize: 34 }}>⭐</div>
          <h2 style={{ margin: "0.5rem 0 0.3rem", fontSize: 20 }}>{t("home.noReviewsYet")}</h2>
          <p className="muted" style={{ maxWidth: 480, margin: "0 auto" }}>
            {t("home.noReviewsDesc", { name: business?.name ?? t("home.yourBusiness") })}
          </p>
          <div className="row" style={{ justifyContent: "center", marginTop: "1.1rem", gap: "0.6rem" }}>
            <a className="btn btn--brand" href="/reputation/link">{t("home.setupReviewLink")}</a>
            <a className="btn btn--soft" href="/reputation/contacts">{t("home.importContacts")}</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1.1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("home.welcome", { name: business?.name ?? "" })}</h1>
          <p className="muted">{t("home.subtitle")}</p>
        </div>
        <div className="row">
          <button className="btn btn--soft btn--sm" onClick={() => toast(t("home.quickRequestsToast"))}>{t("home.quickRequests")}</button>
          <button className="btn btn--soft btn--sm" onClick={() => toast(t("home.campaignsToast"))}>{t("home.campaigns")}</button>
          <button className="btn btn--ghost btn--sm" onClick={() => toast(t("home.kioskModeToast"))}>{t("home.kioskMode")}</button>
        </div>
      </div>

      {/* tabs */}
      <div className="tabs">
        {TABS.map((tb) => (
          <button key={tb.id} className={`tabs__tab ${tab === tb.id ? "is-active" : ""}`} onClick={() => setTab(tb.id)}>
            {t(`home.${tb.label}`)}
          </button>
        ))}
      </div>

      {tab === "reviews" && (
        <>
          <div className="grid grid--3" style={{ marginTop: "1.1rem" }}>
            <StatCard title={t("home.statAggregatedReviews")} value={isLoading ? "…" : String(stats.total)} delta={t("home.deltaThisMonth", { n: addedThisMonth })} />
            <StatCard title={t("home.statAverageRating")} value={isLoading ? "…" : stats.avg} delta="" stars={Number(stats.avg)} />
            <StatCard
              title={t("home.statPrivateFeedback")}
              value={String(stats.privateFeedback)}
              delta={stats.privateFeedback > 0 ? t("home.needsReply") : t("home.nothingPending")}
              tone={stats.privateFeedback > 0 ? "warn" : undefined}
            />
          </div>

          <div className="grid grid--2" style={{ marginTop: "1rem" }}>
            {siteStats.map((s) => (
              <div className="card" key={s.site}>
                <div className="row row--between">
                  <b>{s.site}</b>
                  <span className="badge badge--green">{t("home.recommendedPercent", { percent: s.recommended })}</span>
                </div>
                <div className="row" style={{ marginTop: "0.6rem", gap: "1.6rem" }}>
                  <Kpi label={t("home.kpiReviews")} value={String(s.reviews)} />
                  <Kpi label={t("home.kpiRating")} value={`${s.rating} / ${s.maxRating}`} />
                  <Kpi label={t("home.kpiTrustScore")} value={String(Math.round(s.recommended * 0.94))} />
                </div>
              </div>
            ))}

            <div className="card goal">
              <div className="card__title">{t("home.nextGoal")}</div>
              <div className="goal__level">{t("home.goalLevel")}</div>
              <p style={{ fontWeight: 700, fontSize: 16 }}>
                {stats.needed > 0
                  ? t("home.goalNeeded", { needed: stats.needed })
                  : t("home.goalReached")}
              </p>
              <div className="goal__bar">
                <div className="goal__fill" style={{ width: `${Math.min(100, (Number(stats.avg) / 5) * 100)}%` }} />
              </div>
              <div className="row row--between small muted">
                <span>{t("home.goalCurrent", { avg: stats.avg })}</span>
                <span>{t("home.goalTarget", { fiveStar: stats.fiveStar })}</span>
              </div>
              <button
                className="btn btn--brand btn--block"
                style={{ marginTop: "0.8rem" }}
                onClick={() => toast(t("home.levelUpToast"))}
              >
                {t("home.levelUp")}
              </button>
            </div>

            <div className="card">
              <div className="card__title">{t("home.agentActivity")}</div>
              <p className="small muted">{t("home.agentActivityDesc")}</p>
              {recentActivity.length === 0 ? (
                <div className="row wrap" style={{ marginTop: "0.7rem", gap: "0.5rem" }}>
                  {["seo", "social", "geo"].map((a) => (
                    <Link key={a} to={`/ai-agent/${a}`} className="badge badge--blue" style={{ textDecoration: "none" }}>
                      {a === "seo" ? t("nav.seoAgent") : a === "social" ? t("nav.socialAgent") : t("nav.geoAgent")} · {t("home.configure")}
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
                    {t("home.viewAllActivity")}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {tab === "sentiment" && (
        !sentiment ? (
          <Spinner label={t("home.loadingSentiment")} />
        ) : (
        <div className="grid" style={{ marginTop: "1.1rem" }}>
          <div className="card">
            <div className="card__title">{t("home.sentimentUpdated", { date: sentiment.updatedAt })}</div>
            <p>{sentiment.summary}</p>
          </div>
          <div className="grid grid--2">
            <div className="card">
              <div className="card__title" style={{ color: "var(--ds-main-green-dark)" }}>{t("home.whatsGoingWell")}</div>
              <ul className="bullets">
                {sentiment.whatsGoingWell.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
            <div className="card">
              <div className="card__title" style={{ color: "var(--ds-danger)" }}>{t("home.areasToImprove")}</div>
              <ul className="bullets">
                {sentiment.areasToImprove.map((w) => <li key={w}>{w}</li>)}
              </ul>
            </div>
          </div>
          <div className="card">
            <div className="card__title">{t("home.actionPlan")}</div>
            <table className="table">
              <thead>
                <tr><th>{t("home.horizon")}</th><th>{t("home.task")}</th><th>{t("home.priority")}</th></tr>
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
            <div className="card__title">{t("home.rankTracker")}</div>
            <div className="placeholderBox">
              <b>{t("home.geogridTitle")}</b>
              <span className="muted small">{t("home.geogridDesc")}</span>
              <span className="badge badge--brand">{t("home.phase3")}</span>
            </div>
          </div>
          <div className="card">
            <div className="card__title">{t("home.competitorAnalysis")}</div>
            <div className="placeholderBox">
              <b>{t("home.scatterTitle")}</b>
              <span className="muted small">{t("home.quadrantsDesc")}</span>
              <span className="badge badge--brand">{t("home.phase3")}</span>
            </div>
          </div>
        </div>
      )}

      {tab === "google" && (
        <div className="grid grid--3" style={{ marginTop: "1.1rem" }}>
          <StatCard
            title={t("home.statSearchImpressions")}
            value={sc.totalImpressions.toLocaleString()}
            delta={t("home.deltaAvgPosition", { pos: Math.round(sc.avgPosition) })}
          />
          <StatCard
            title={t("home.statActions")}
            value={sc.totalClicks.toLocaleString()}
            delta={t("home.ctrBadge", { n: ((sc.totalClicks / sc.totalImpressions) * 100).toFixed(1) })}
          />
          <StatCard
            title={t("home.statTopKeyword")}
            value={sc.queries[0]?.q ?? "—"}
            delta={t("home.clicksBadge", { n: sc.queries[0]?.clicks ?? 0 })}
          />
        </div>
      )}

      {/* Your results */}
      <div className="row row--between" style={{ margin: "2rem 0 0.8rem" }}>
        <h2 style={{ fontSize: 19 }}>{t("home.resultsTitle")}</h2>
        <button className="btn btn--ghost btn--sm" onClick={exportCsv}>{t("home.exportCsv")}</button>
      </div>
      <div className="grid grid--3">
        {results.map((r) => (
          <div className="card" key={r.id}>
            <div className="card__title">{t(`home.${r.id}`)}</div>
            <div className="row row--between">
              <span style={{ fontSize: 26, fontWeight: 800 }}>{r.value}</span>
              {r.delta && <span className="badge badge--green">{r.delta}</span>}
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
        {delta && <span className={`badge ${tone === "warn" ? "" : "badge--green"}`}>{delta}</span>}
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
