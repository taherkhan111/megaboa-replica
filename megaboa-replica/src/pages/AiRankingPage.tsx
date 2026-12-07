import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AI_PROVIDERS, RADII, apiGetAiRanking, availableKeywords } from "../lib/visibilityApi";
import { Spinner, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";

/**
 * AI Ranking — visibility of your business inside ChatGPT, Gemini,
 * Perplexity and Grok answers for a keyword + radius.
 */
export default function AiRankingPage() {
  const { t } = useTranslation();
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
          <h1 style={{ fontSize: 26 }}>{t("airanking.title")}</h1>
          <p className="muted">{t("airanking.subtitle")}</p>
        </div>
        <div className="row wrap" style={{ gap: "0.5rem" }}>
          <select className="select" style={{ width: 190 }} value={keyword} onChange={(e) => setKeyword(e.target.value)}>
            {availableKeywords().map((k) => <option key={k}>{k}</option>)}
          </select>
          <select className="select" style={{ width: 110 }} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
            {RADII.map((r) => <option key={r} value={r}>{t("airanking.radiusOption", { radius: r })}</option>)}
          </select>
          <button className="btn btn--soft" title={t("airanking.settingsBtnTitle")} onClick={() => setSettingsOpen(true)}>
            {t("airanking.settingsBtn")}
          </button>
        </div>
      </div>

      {/* summary strip */}
      <div className="grid grid--3" style={{ marginBottom: "1rem" }}>
        <div className="card">
          <div className="card__title">{t("airanking.summary1Title")}</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}>{t("airanking.summary1Value", { found: foundCount, total: AI_PROVIDERS.length })}</div>
          <span className="muted small">{t("airanking.summary1Sub", { keyword, radius })}</span>
        </div>
        <div className="card">
          <div className="card__title">{t("airanking.summary2Title")}</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: foundCount > 0 ? "var(--ds-main-green-dark)" : undefined }}>{avgRank}</div>
          <span className="muted small">{t("airanking.summary2Sub")}</span>
        </div>
        <div className="card">
          <div className="card__title">{t("airanking.summary3Title")}</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}>{t("airanking.summary3Value")}</div>
          <span className="muted small">{t("airanking.summary3Sub")}</span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: "1rem" }}>
        <div className="card__title">{t("airanking.introTitle")}</div>
        <p className="muted small" style={{ marginTop: "-.3rem" }}>
          {t("airanking.introText")}
        </p>
      </div>

      {isLoading || !results ? (
        <Spinner label={t("airanking.loading")} />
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
                      <div className="muted small">{t("airanking.rankingDetails")}</div>
                    </div>
                  </div>
                  <span className={`badge ${offList ? "" : "badge--green"}`}>
                    {offList ? t("airanking.notRanked") : `#${res.yourRank}`}
                  </span>
                </div>

                <ol className="air__list">
                  {res.candidates.map((c, i) => (
                    <li key={c.name} className={`air__cand ${c.isYou ? "is-you" : ""}`}>
                      <span className="air__rank">{i + 1}</span>
                      <div style={{ flex: 1 }}>
                        <b className="small">{c.name} {c.isYou && <span className="badge badge--brand" style={{ marginLeft: 4 }}>{t("airanking.youBadge")}</span>}</b>
                        <div className="muted" style={{ fontSize: 12 }}>{c.mention}</div>
                      </div>
                    </li>
                  ))}
                </ol>

                <button
                  className="btn btn--soft btn--sm"
                  onClick={() => setOpenReason(openReason === res.providerId ? null : res.providerId)}
                >
                  {offList ? t("airanking.ctaNotRanked") : t(`airanking.${ctaKey(res.providerId)}`)}
                </button>

                {openReason === res.providerId && (
                  <div className="air__reason">
                    <b className="small">{offList ? t("airanking.reasonNotRanked") : t("airanking.reasonRanked")}</b>
                    <p className="small muted" style={{ margin: ".3rem 0 0" }}>
                      {offList ? res.offListReason : res.yourReason}
                    </p>
                    <p className="small muted" style={{ margin: ".5rem 0 0", fontStyle: "italic" }}>
                      {t("airanking.reasonNote", { providerName: res.providerName })}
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
          <h2 style={{ fontSize: 19 }}>{t("airanking.settingsTitle")}</h2>
          <p className="muted small">
            {t("airanking.settingsDesc")}
          </p>
          <div className="ct__form">
            <div className="field">
              <label>{t("airanking.labelKeyword")}</label>
              <select className="select" value={keyword} onChange={(e) => setKeyword(e.target.value)}>
                {availableKeywords().map((k) => <option key={k}>{k}</option>)}
              </select>
            </div>
            <div className="field">
              <label>{t("airanking.labelRadius")}</label>
              <select className="select" value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
                {RADII.map((r) => <option key={r} value={r}>{t("airanking.radiusOption", { radius: r })}</option>)}
              </select>
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setSettingsOpen(false)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              onClick={() => {
                setSettingsOpen(false);
                toast(t("airanking.toast"));
              }}
            >
              {t("common.saveSettings")}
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

function ctaKey(providerId: string) {
  return providerId === "chatgpt" ? "ctaRankedChatgpt" : "ctaRanked";
}
