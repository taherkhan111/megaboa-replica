import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AI_PROVIDERS, RADII, apiGetAiRanking, availableKeywords } from "../lib/visibilityApi";
import { Spinner, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";

/**
 * AI Ranking — visibility of your business inside ChatGPT, Gemini,
 * Perplexity and Grok answers for a keyword + radius.
 */
export default function AiRankingPage() {
  const toast = useToast();
  const [keyword, setKeyword] = useState(availableKeywords()[0]);
  const [radius, setRadius] = useState(5);
  const [openReason, setOpenReason] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const { data: results, isLoading } = useQuery({
    queryKey: ["aiRank", keyword, radius],
    queryFn: () => apiGetAiRanking(keyword, radius),
  });

  const foundCount = results?.filter((r) => r.yourRank !== null).length ?? 0;
  const avgRank =
    results && foundCount > 0
      ? (results.filter((r) => r.yourRank !== null).reduce((s, r) => s + (r.yourRank ?? 0), 0) / foundCount).toFixed(1)
      : "—";

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>AI Ranking</h1>
          <p className="muted">How your business ranks when people ask AI assistants for recommendations near you.</p>
        </div>
        <div className="row wrap" style={{ gap: "0.5rem" }}>
          <select className="select" style={{ width: 190 }} value={keyword} onChange={(e) => setKeyword(e.target.value)}>
            {availableKeywords().map((k) => <option key={k}>{k}</option>)}
          </select>
          <select className="select" style={{ width: 110 }} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
            {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
          </select>
          <button className="btn btn--soft" title="Configure report settings" onClick={() => setSettingsOpen(true)}>
            ⚙ Settings
          </button>
        </div>
      </div>

      {/* summary strip */}
      <div className="grid grid--3" style={{ marginBottom: "1rem" }}>
        <div className="card">
          <div className="card__title">Providers ranking you</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}>{foundCount} / {AI_PROVIDERS.length}</div>
          <span className="muted small">for “{keyword}” at {radius}km</span>
        </div>
        <div className="card">
          <div className="card__title">Average position</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: foundCount > 0 ? "var(--ds-main-green-dark)" : undefined }}>{avgRank}</div>
          <span className="muted small">across providers that listed you</span>
        </div>
        <div className="card">
          <div className="card__title">Report cadence</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}>Monthly</div>
          <span className="muted small">settings affect next month's report</span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: "1rem" }}>
        <div className="card__title">AI Providers Ranking</div>
        <p className="muted small" style={{ marginTop: "-.3rem" }}>
          Each provider uses its own methodology to search, evaluate, and rank candidates within a specific area.
        </p>
      </div>

      {isLoading || !results ? (
        <Spinner label="Querying AI providers…" />
      ) : (
        <div className="grid grid--2">
          {results.map((res) => {
            const provider = AI_PROVIDERS.find((p) => p.id === res.providerId)!;
            const offList = res.yourRank === null;
            return (
              <div key={res.providerId} className="card">
                <div className="row row--between">
                  <div className="row" style={{ gap: "0.6rem" }}>
                    <span style={{ fontSize: 22 }}>{provider.logo}</span>
                    <div>
                      <b>{res.providerName}</b>
                      <div className="muted small">ranking details</div>
                    </div>
                  </div>
                  <span className={`badge ${offList ? "" : "badge--green"}`}>
                    {offList ? "Not ranked" : `#${res.yourRank}`}
                  </span>
                </div>

                <ol className="air__list">
                  {res.candidates.map((c, i) => (
                    <li key={c.name} className={`air__cand ${c.isYou ? "is-you" : ""}`}>
                      <span className="air__rank">{i + 1}</span>
                      <div style={{ flex: 1 }}>
                        <b className="small">{c.name} {c.isYou && <span className="badge badge--brand" style={{ marginLeft: 4 }}>You</span>}</b>
                        <div className="muted" style={{ fontSize: 12 }}>{c.mention}</div>
                      </div>
                    </li>
                  ))}
                </ol>

                <button
                  className="btn btn--soft btn--sm"
                  onClick={() => setOpenReason(openReason === res.providerId ? null : res.providerId)}
                >
                  {offList ? "Why am I not ranked?" : cta(res.providerId)}
                </button>

                {openReason === res.providerId && (
                  <div className="air__reason">
                    <b className="small">{offList ? "Why am I not ranked?" : "Why am I ranked here?"}</b>
                    <p className="small muted" style={{ margin: ".3rem 0 0" }}>
                      {offList ? res.offListReason : res.yourReason}
                    </p>
                    <p className="small muted" style={{ margin: ".5rem 0 0", fontStyle: "italic" }}>
                      View the results from the {res.providerName} analysis, including the list of candidates ranked
                      in the order returned by {res.providerName}.
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {settingsOpen && (
        <Overlay onClose={() => setSettingsOpen(false)}>
          <h2 style={{ fontSize: 19 }}>AI Rank Analysis Settings</h2>
          <p className="muted small">
            Configure the keyword and map radius used to analyze your visibility across AI platforms. These settings
            will be used to generate next month's report, defining the search term to track and the geographic area
            used to identify competitors and measure your visibility.
          </p>
          <div className="ct__form">
            <div className="field">
              <label>Search Keyword</label>
              <select className="select" value={keyword} onChange={(e) => setKeyword(e.target.value)}>
                {availableKeywords().map((k) => <option key={k}>{k}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Map Radius</label>
              <select className="select" value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
              </select>
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setSettingsOpen(false)}>Cancel</button>
            <button
              className="btn btn--brand"
              onClick={() => {
                setSettingsOpen(false);
                toast("Report settings updated. Changes will be reflected in the next monthly report");
              }}
            >
              Save settings
            </button>
          </div>
        </Overlay>
      )}

      <style>{`
        .air__list { list-style: none; padding: 0; margin: .9rem 0; display: flex; flex-direction: column; gap: .4rem; counter-reset: air; }
        .air__cand { display: flex; align-items: center; gap: .6rem; border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: .5rem .7rem; background: #fff; }
        .air__cand.is-you { border-color: var(--brand); background: var(--brand-tint); }
        .air__rank { width: 24px; height: 24px; border-radius: 50%; background: var(--ds-primary-5); display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; flex-shrink: 0; }
        .air__cand.is-you .air__rank { background: var(--brand); color: #fff; }
        .air__reason { margin-top: .7rem; background: var(--ds-primary-5); border-radius: var(--ds-corners); padding: .7rem .85rem; border-left: 3px solid var(--brand); }
      `}</style>
    </div>
  );
}

function cta(providerId: string) {
  return providerId === "chatgpt" ? "Why am I ranked here?" : "Why ranked here?";
}
