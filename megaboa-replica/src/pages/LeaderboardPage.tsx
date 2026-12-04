import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGetEmployees } from "../lib/peopleApi";
import { PERIODS, type PeriodId } from "../data/seedPeople";
import { Spinner, useToast } from "../components/ui";

type SortKey = "visits" | "reviews" | "conversion";

const SORTS: { id: SortKey; label: string }[] = [
  { id: "visits", label: "Visits" },
  { id: "reviews", label: "Reviews" },
  { id: "conversion", label: "Conversion Rate" },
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
  const toast = useToast();
  const { data: employees = [], isLoading } = useQuery({ queryKey: ["employees"], queryFn: apiGetEmployees });
  const [period, setPeriod] = useState<PeriodId>("month");
  const [sort, setSort] = useState<SortKey>("reviews");

  const factor = PERIODS.find((p) => p.id === period)?.factor ?? 1;
  const rows = useMemo(() => computeLeaderboard(employees, factor, sort), [employees, factor, sort]);

  if (isLoading) return <Spinner label="Loading leaderboard…" />;

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Leaderboard</h1>
          <p className="muted">Rank your team by visits, attributed reviews or conversion rate — internal or public.</p>
        </div>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/preview/leaderboard`); toast("Public leaderboard link copied"); }}>
            Copy public link
          </button>
          <a className="btn btn--soft" href="/preview/leaderboard" target="_blank" rel="noreferrer">Open public view ↗</a>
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
        <span className="muted small" style={{ marginRight: "0.3rem" }}>Rank by:</span>
        {SORTS.map((s) => (
          <button key={s.id} className={`ct__tag ${sort === s.id ? "is-active" : ""}`} onClick={() => setSort(s.id)}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <table className="ct__table">
          <thead>
            <tr><th style={{ width: 60 }}>Rank</th><th>Employee</th><th>Visits</th><th>Attributed reviews</th><th>Conversion rate</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <td style={{ fontSize: 18 }}>{r.rank <= 3 ? MEDALS[r.rank - 1] : `#${r.rank}`}</td>
                <td>
                  <b>{r.name}</b> {!r.active && <span className="badge">Inactive</span>}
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
        Counts scale with the selected period (all-time figures are the source of truth in this demo).
      </p>

      <style>{`
        .lb__bar { width: 90px; height: 7px; background: var(--ds-primary-5); border-radius: 99px; overflow: hidden; }
        .lb__fill { height: 100%; background: linear-gradient(90deg, var(--brand), var(--ds-main-green)); border-radius: 99px; }
      `}</style>
    </div>
  );
}
