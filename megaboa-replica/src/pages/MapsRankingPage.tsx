import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  RADII,
  apiGetRankSnapshot,
  availableKeywords,
  availableMonths,
} from "../lib/visibilityApi";
import { Spinner } from "../components/ui";
import { businessName } from "../lib/scope";

const SIZE = 7; // 7x7 geogrid

/** Position → legend bucket (copy from the real app). */
function bucket(pos: number) {
  if (pos === 0) return "you";
  if (pos <= 3) return "excellent";
  if (pos <= 10) return "good";
  if (pos <= 20) return "average";
  return "poor";
}

const BUCKET_COLOR: Record<string, string> = {
  you: "#1d1d1f",
  excellent: "#2e9e5b",
  good: "#8bc53f",
  average: "#f2b705",
  poor: "#e5533d",
};

const LEGEND = [
  { key: "excellent", titleKey: "legendExcellentTitle", shortKey: "legendExcellentShort", descriptionKey: "legendExcellentDesc", color: BUCKET_COLOR.excellent },
  { key: "good", titleKey: "legendGoodTitle", shortKey: "legendGoodShort", descriptionKey: "legendGoodDesc", color: BUCKET_COLOR.good },
  { key: "average", titleKey: "legendAverageTitle", shortKey: "legendAverageShort", descriptionKey: "legendAverageDesc", color: BUCKET_COLOR.average },
  { key: "poor", titleKey: "legendPoorTitle", shortKey: "legendPoorShort", descriptionKey: "legendPoorDesc", color: BUCKET_COLOR.poor },
];

export default function MapsRankingPage() {
  const { t } = useTranslation();
  const [keyword, setKeyword] = useState(availableKeywords()[0]);
  const [radius, setRadius] = useState(5);
  const [month, setMonth] = useState(availableMonths()[0]);
  const [hovered, setHovered] = useState<{ x: number; y: number; pos: number } | null>(null);

  const { data: snap, isLoading } = useQuery({
    queryKey: ["rank", keyword, radius, month],
    queryFn: () => apiGetRankSnapshot(keyword, radius, month),
  });

  const counts = useMemo(() => {
    const c = { excellent: 0, good: 0, average: 0, poor: 0 };
    snap?.points.forEach((p) => {
      const b = bucket(p.pos);
      if (b !== "you") c[b as keyof typeof c]++;
    });
    return c;
  }, [snap]);

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("maps.title")}</h1>
          <p className="muted">{t("maps.subtitle")}</p>
        </div>
        <div className="row wrap" style={{ gap: "0.5rem" }}>
          <select className="select" style={{ width: 190 }} value={keyword} onChange={(e) => setKeyword(e.target.value)}>
            {availableKeywords().map((k) => <option key={k}>{k}</option>)}
          </select>
          <select className="select" style={{ width: 110 }} value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
            {RADII.map((r) => <option key={r} value={r}>{t("maps.radiusOption", { radius: r })}</option>)}
          </select>
          <select className="select" style={{ width: 140 }} value={month} onChange={(e) => setMonth(e.target.value)}>
            {availableMonths().map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid--2" style={{ gridTemplateColumns: "1fr 320px" }}>
        {/* map */}
        <div className="card" style={{ padding: "1.1rem" }}>
          {isLoading || !snap ? (
            <Spinner label={t("maps.loading")} />
          ) : (
            <>
              <div className="rk__map">
                {/* stylized streets */}
                <div className="rk__street rk__street--h" style={{ top: "33%" }} />
                <div className="rk__street rk__street--h" style={{ top: "66%" }} />
                <div className="rk__street rk__street--v" style={{ left: "33%" }} />
                <div className="rk__street rk__street--v" style={{ left: "66%" }} />
                <div className="rk__park" />

                <div className="rk__grid">
                  {snap.points.map((p) => {
                    const b = bucket(p.pos);
                    const isYou = b === "you";
                    return (
                      <button
                        key={`${p.x}-${p.y}`}
                        className={`rk__pin ${isYou ? "rk__pin--you" : ""}`}
                        style={{ background: BUCKET_COLOR[b] }}
                        title={isYou ? t("maps.yourBusiness") : t("maps.position", { pos: p.pos })}
                        onMouseEnter={() => setHovered(p)}
                        onMouseLeave={() => setHovered(null)}
                      >
                        {isYou ? "📍" : p.pos}
                      </button>
                    );
                  })}
                </div>

                {hovered && (
                  <div className="rk__tip">
                    <b>{hovered.pos === 0 ? t("maps.yourBusiness") : t("maps.positionHash", { pos: hovered.pos })}</b>
                    <span className="small muted">
                      {hovered.pos === 0
                        ? t("maps.appearsHere", { name: businessName() })
                        : t("maps.fromThisSpot", { label: t(`maps.${bucketLabel(hovered.pos)}`) })}
                    </span>
                  </div>
                )}
              </div>

              <div className="row row--between wrap" style={{ marginTop: "0.9rem", gap: "0.6rem" }}>
                <div className="row wrap" style={{ gap: "0.8rem" }}>
                  {LEGEND.map((l) => (
                    <span key={l.key} className="row small" style={{ gap: "0.35rem" }}>
                      <i style={{ width: 11, height: 11, borderRadius: "50%", background: l.color, display: "inline-block" }} />
                      {t(`maps.${l.titleKey}`)}
                    </span>
                  ))}
                </div>
                <span className="muted small">{t("maps.radiusLine", { radius: snap.radius, month: snap.month })}</span>
              </div>
            </>
          )}
        </div>

        {/* side panel */}
        <div>
          <div className="card">
            <div className="card__title">{t("maps.googleMapsRanking")}</div>
            {snap && (
              <>
                <div className="rk__avg">
                  <span className="muted small">{t("maps.averagePosition")}</span>
                  <b style={{ fontSize: 30 }}>{snap.avgPosition}</b>
                </div>
                <div className="rk__counts">
                  {LEGEND.map((l) => (
                    <div key={l.key} className="rk__count">
                      <i style={{ background: l.color }} />
                      <b>{counts[l.key as keyof typeof counts]}</b>
                      <span className="small muted">{t(`maps.${l.shortKey}`)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="card" style={{ marginTop: "1rem" }}>
            <div className="card__title">{t("maps.positionsMean")}</div>
            {LEGEND.map((l) => (
              <div key={l.key} className="rk__legendRow">
                <i style={{ background: l.color }} />
                <div>
                  <b className="small">{t(`maps.${l.titleKey}`)}</b>
                  <div className="muted small">{t(`maps.${l.descriptionKey}`)}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginTop: "1rem" }}>
            <div className="card__title">{t("maps.reportSettings")}</div>
            <p className="muted small">
              {t("maps.reportIntro")} <b>{t("maps.reportBold")}</b> {t("maps.reportOutro")}
            </p>
          </div>
        </div>
      </div>

      <style>{`
        .rk__map { position: relative; background: linear-gradient(135deg, #eef2e6, #e7edf3); border-radius: var(--ds-corners); padding: 1.4rem; min-height: 430px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
        .rk__street { position: absolute; background: #fff; opacity: .8; }
        .rk__street--h { left: 0; right: 0; height: 10px; }
        .rk__street--v { top: 0; bottom: 0; width: 10px; }
        .rk__park { position: absolute; width: 90px; height: 70px; background: rgba(106,158,46,.18); border-radius: 10px; right: 8%; bottom: 10%; }
        .rk__grid { position: relative; display: grid; grid-template-columns: repeat(${SIZE}, 1fr); gap: 10px; z-index: 1; }
        .rk__pin { width: 46px; height: 46px; border-radius: 50%; border: 2.5px solid #fff; box-shadow: 0 3px 8px rgba(0,0,0,.22); color: #fff; font-weight: 800; font-size: 13.5px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: transform .12s; }
        .rk__pin:hover { transform: scale(1.12); z-index: 2; }
        .rk__pin--you { font-size: 19px; background: #1d1d1f !important; }
        .rk__tip { position: absolute; top: 12px; left: 12px; background: #fff; border-radius: 10px; box-shadow: var(--shadow-md); padding: .55rem .8rem; display: flex; flex-direction: column; z-index: 3; }
        .rk__avg { display: flex; align-items: baseline; justify-content: space-between; padding-bottom: .7rem; border-bottom: 1px solid var(--ds-primary-5); }
        .rk__counts { display: flex; flex-direction: column; gap: .5rem; margin-top: .7rem; }
        .rk__count { display: flex; align-items: center; gap: .5rem; }
        .rk__count i { width: 10px; height: 10px; border-radius: 50%; }
        .rk__count b { min-width: 24px; }
        .rk__legendRow { display: flex; gap: .55rem; align-items: flex-start; padding: .45rem 0; }
        .rk__legendRow i { width: 10px; height: 10px; border-radius: 50%; margin-top: 5px; flex-shrink: 0; }
        @media (max-width: 900px) { .grid--2 { grid-template-columns: 1fr !important; } .rk__pin { width: 36px; height: 36px; font-size: 12px; } }
      `}</style>
    </div>
  );
}

function bucketLabel(pos: number) {
  if (pos <= 3) return "bucketTop";
  if (pos <= 10) return "bucketStrong";
  if (pos <= 20) return "bucketMid";
  return "bucketLower";
}
