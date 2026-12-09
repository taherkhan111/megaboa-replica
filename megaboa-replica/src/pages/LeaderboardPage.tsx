import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetEmployees } from "../lib/peopleApi";
import { PERIODS, type PeriodId } from "../data/seedPeople";
import { Spinner, useToast } from "../components/ui";

type SortKey = "visits" | "reviews" | "conversion";

const SORTS: { id: SortKey; label: string }[] = [
  { id: "visits", label: "leaderboard.sortVisits" },
  { id: "reviews", label: "leaderboard.sortReviews" },
  { id: "conversion", label: "leaderboard.sortConversion" },
];

export interface RankRow {
  rank: number;
  name: string;
  role: string;
  active: boolean;
  visits: number;
  reviews: number;
  conversion: number;
}

export function computeLeaderboard(
  employees: { name: string; role: string; active: boolean; visits: number; attributedReviews: number }[],
  periodFactor: number,
  sort: SortKey,
): RankRow[] {
  const rows = employees.map((e) => {
    const visits = Math.round(e.visits * periodFactor);
    const reviews = Math.round(e.attributedReviews * periodFactor);
    return {
      rank: 0,
      name: e.name,
      role: e.role,
      active: e.active,
      visits,
      reviews,
      conversion: visits === 0 ? 0 : (reviews / visits) * 100,
    };
  });
  rows.sort((a, b) =>
    sort === "visits" ? b.visits - a.visits : sort === "reviews" ? b.reviews - a.reviews : b.conversion - a.conversion,
  );
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

const MEDALS = ["🥇", "🥈", "🥉"];

export default function LeaderboardPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { data: employees = [], isLoading } = useQuery({ queryKey: ["employees"], queryFn: apiGetEmployees });
  const [period, setPeriod] = useState<PeriodId>("month");
  const [sort, setSort] = useState<SortKey>("reviews");

  const factor = PERIODS.find((p) => p.id === period)?.factor ?? 1;
  const rows = useMemo(() => computeLeaderboard(employees, factor, sort), [employees, factor, sort]);

  if (isLoading) return <Spinner label={t("leaderboard.loading")} />;

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("leaderboard.title")}</h1>
          <p className="muted">{t("leaderboard.desc")}</p>
        </div>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/preview/leaderboard`); toast(t("leaderboard.linkCopied")); }}>
            {t("leaderboard.copyPublicLink")}
          </button>
          <a className="btn btn--soft" href="/preview/leaderboard" target="_blank" rel="noreferrer">{t("leaderboard.openPublicView")}</a>
        </div>
      </div>

      <div className="row wrap" style={{ gap: "0.5rem", marginBottom: "0.6rem" }}>
        {PERIODS.map((p) => (
          <button key={p.id} className={`ct__tag ${period === p.id ? "is-active" : ""}`} onClick={() => setPeriod(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      <div className="row wrap" style={{ gap: "0.5rem", marginBottom: "1rem" }}>
        <span className="muted small" style={{ marginRight: "0.3rem" }}>{t("leaderboard.rankBy")}</span>
        {SORTS.map((s) => (
          <button key={s.id} className={`ct__tag ${sort === s.id ? "is-active" : ""}`} onClick={() => setSort(s.id)}>
            {t(s.label)}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="ct__table">
          <thead>
            <tr><th style={{ width: 60 }}>{t("leaderboard.colRank")}</th><th>{t("leaderboard.colEmployee")}</th><th>{t("leaderboard.colVisits")}</th><th>{t("leaderboard.colAttributed")}</th><th>{t("leaderboard.conversionRate")}</th></tr>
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
                <td style={{ fontSize: 18 }}>{r.rank <= 3 ? MEDALS[r.rank - 1] : `#${r.rank}`}</td>
                <td>
                  <b>{r.name}</b> {!r.active && <span className="badge">{t("leaderboard.inactive")}</span>}
                  <div className="muted small">{r.role}</div>
                </td>
                <td>{r.visits}</td>
                <td><b>{r.reviews}</b></td>
                <td>
                  <div className="row" style={{ gap: "0.6rem" }}>
                    <div className="lb__bar"><div className="lb__fill" style={{ width: `${Math.min(100, r.conversion * 4)}%` }} /></div>
                    <b>{r.conversion.toFixed(1)}%</b>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="muted small" style={{ marginTop: "0.7rem" }}>
        {t("leaderboard.countsNote")}
      </p>

      <style>{`
        .lb__bar { width: 90px; height: 7px; background: var(--ds-primary-5); border-radius: 99px; overflow: hidden; }
        .lb__fill { height: 100%; background: linear-gradient(90deg, var(--brand), var(--ds-main-green)); border-radius: 99px; }
      `}</style>
    </div>
  );
}
