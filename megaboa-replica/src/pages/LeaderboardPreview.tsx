import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetEmployees } from "../lib/peopleApi";
import { businessName, businessSlug } from "../lib/scope";
import { computeLeaderboard } from "./LeaderboardPage";

/** Public, unguarded leaderboard (shareable link like Megaboa's public leaderboard). */
export default function LeaderboardPreview() {
  const { t } = useTranslation();
  const { data: employees = [] } = useQuery({ queryKey: ["employees"], queryFn: apiGetEmployees });
  const rows = useMemo(() => computeLeaderboard(employees, 1, "reviews"), [employees]);
  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div className="lbp">
      <div className="lbp__inner">
        <div className="lbp__brand">☀️ {businessName()}</div>
        <h1>{t("leaderboard.previewTitle")}</h1>
        <p className="muted">{t("leaderboard.previewDesc")}</p>

        {rows.length > 0 && (
          <div className="lbp__podium">
            {rows.slice(0, 3).map((r) => (
              <div key={r.name} className={`lbp__pod ${r.rank === 1 ? "is-first" : ""}`}>
                <span style={{ fontSize: 26 }}>{medals[r.rank - 1]}</span>
                <b>{r.name}</b>
                <span className="small muted">{t("leaderboard.podiumStat", { count: r.reviews, pct: r.conversion.toFixed(0) })}</span>
              </div>
            ))}
          </div>
        )}

        <table className="ct__table" style={{ marginTop: "1.2rem", background: "#fff", borderRadius: 12, overflow: "hidden" }}>
          <thead>
            <tr><th>{t("leaderboard.colRank")}</th><th>{t("leaderboard.colTeamMember")}</th><th>{t("leaderboard.colVisits")}</th><th>{t("leaderboard.colReviews")}</th><th>{t("leaderboard.colConversion")}</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", padding: "2.5rem 1rem" }}>
                  <b>{t("leaderboard.emptyTitle")}</b>
                  <div className="muted small" style={{ marginTop: ".3rem" }}>{t("leaderboard.emptyBody")}</div>
                </td>
              </tr>
            ) : rows.map((r) => (
              <tr key={r.name}>
                <td>{r.rank <= 3 ? medals[r.rank - 1] : `#${r.rank}`}</td>
                <td><b>{r.name}</b><div className="muted small">{r.role}</div></td>
                <td>{r.visits}</td>
                <td><b>{r.reviews}</b></td>
                <td>{r.conversion.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="muted small" style={{ marginTop: "1rem" }}>{t("leaderboard.poweredBy")} · review.{businessSlug()}.co</p>
      </div>

      <style>{`
        .lbp { min-height: 100vh; background: linear-gradient(160deg, #eef4e4, #f8f9fa 60%); padding: 2.5rem 1rem; font-family: var(--font-sans); }
        .lbp__inner { width: min(640px, 96vw); margin: 0 auto; background: #fff; border-radius: 20px; box-shadow: var(--shadow-md); padding: 2rem; }
        .lbp__brand { font-weight: 800; color: var(--brand-dark); letter-spacing: .04em; margin-bottom: .8rem; }
        .lbp__inner h1 { font-size: 26px; }
        .lbp__podium { display: grid; grid-template-columns: repeat(3, 1fr); gap: .7rem; margin-top: 1.3rem; }
        .lbp__pod { display: flex; flex-direction: column; align-items: center; gap: .2rem; text-align: center; background: var(--ds-background); border: 1px solid var(--ds-main-border); border-radius: 14px; padding: .9rem .5rem; }
        .lbp__pod.is-first { background: linear-gradient(160deg, #fdf6dd, #fff); border-color: #e7d489; }
      `}</style>
    </div>
  );
}
