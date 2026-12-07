import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetReviews } from "../lib/coreApi";
import {
  apiGetWidgetSettings,
  apiSaveWidgetSettings,
  widgetEmbedCode,
} from "../lib/peopleApi";
import type { WidgetSettings, WidgetType } from "../types";
import { Spinner, Stars, useToast } from "../components/ui";

const TYPES: { id: WidgetType; labelKey: string; descKey: string }[] = [
  { id: "carousel", labelKey: "typeCarousel", descKey: "typeCarouselDesc" },
  { id: "grid", labelKey: "typeGrid", descKey: "typeGridDesc" },
  { id: "popup", labelKey: "typePopup", descKey: "typePopupDesc" },
  { id: "badge", labelKey: "typeBadge", descKey: "typeBadgeDesc" },
];

const SOURCES = ["Google", "Facebook"];

export default function WidgetsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useQuery({ queryKey: ["widget"], queryFn: apiGetWidgetSettings });
  const { data: reviews = [] } = useQuery({ queryKey: ["reviews"], queryFn: apiGetReviews });

  const [draft, setDraft] = useState<WidgetSettings | null>(null);
  const [copied, setCopied] = useState(false);

  if (settings && !draft) setDraft(settings);

  const saveMutation = useMutation({
    mutationFn: apiSaveWidgetSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(["widget"], saved);
      toast(t("widgets.toastSaved"));
    },
  });

  const previewReviews = useMemo(() => {
    if (!draft) return [];
    return reviews
      .filter((r) => {
        const norm = r.maxRating === 10 ? r.rating / 2 : r.rating;
        if (norm < draft.minRating) return false;
        if (draft.sources.length > 0 && !draft.sources.includes(r.source)) return false;
        if (draft.reviewType === "Public" && r.source === "Private Feedback") return false;
        return true;
      })
      .slice(0, 4);
  }, [reviews, draft]);

  if (isLoading || !draft) return <Spinner label={t("widgets.loading")} />;

  const embed = widgetEmbedCode(draft);

  function update<K extends keyof WidgetSettings>(key: K, value: WidgetSettings[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("widgets.title")}</h1>
          <p className="muted">{t("widgets.subtitle")}</p>
        </div>
        <button className="btn btn--brand" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate(draft)}>
          {saveMutation.isPending ? t("common.saving") : t("common.saveSettings")}
        </button>
      </div>

      <div className="grid grid--2">
        {/* settings */}
        <div>
          <div className="card">
            <div className="card__title">{t("widgets.displayType")}</div>
            <div className="wd__types">
              {TYPES.map((ty) => (
                <button
                  key={ty.id}
                  className={`wd__type ${draft.type === ty.id ? "is-on" : ""}`}
                  onClick={() => update("type", ty.id)}
                >
                  <b>{t(`widgets.${ty.labelKey}`)}</b>
                  <span className="small muted">{t(`widgets.${ty.descKey}`)}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="card" style={{ marginTop: "1rem" }}>
            <div className="card__title">{t("widgets.filtersTitle")}</div>
            <div className="field" style={{ marginBottom: "0.8rem" }}>
              <label>{t("widgets.labelSources")}</label>
              <div className="row" style={{ gap: "0.5rem" }}>
                {SOURCES.map((s) => {
                  const on = draft.sources.includes(s);
                  return (
                    <label key={s} className="row small" style={{ gap: "0.4rem", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={on}
                        style={{ accentColor: "var(--brand)" }}
                        onChange={() =>
                          update("sources", on ? draft.sources.filter((x) => x !== s) : [...draft.sources, s])
                        }
                      />
                      {s}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="row" style={{ gap: "0.8rem", marginBottom: "0.8rem" }}>
              <div className="field" style={{ flex: 1 }}>
                <label>{t("widgets.labelMinRating")}</label>
                <select className="select" value={draft.minRating} onChange={(e) => update("minRating", Number(e.target.value))}>
                  <option value={1}>{t("widgets.optAllRatings")}</option>
                  <option value={3}>{t("widgets.opt3")}</option>
                  <option value={4}>{t("widgets.opt4")}</option>
                  <option value={5}>{t("widgets.opt5")}</option>
                </select>
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label>{t("widgets.labelReviewType")}</label>
                <select className="select" value={draft.reviewType} onChange={(e) => update("reviewType", e.target.value as WidgetSettings["reviewType"])}>
                  <option value="All">{t("widgets.reviewAll")}</option>
                  <option value="Public">{t("widgets.reviewPublic")}</option>
                  <option value="Video Testimonials">{t("widgets.reviewVideo")}</option>
                </select>
              </div>
            </div>

            <label className="row row--between lk__toggle" style={{ marginBottom: "0.5rem" }}>
              <span className="small" style={{ fontWeight: 600 }}>{t("widgets.toggleLeaveReview")}</span>
              <input type="checkbox" checked={draft.showLeaveReview} onChange={(e) => update("showLeaveReview", e.target.checked)} />
            </label>
            <label className="row row--between lk__toggle">
              <span className="small" style={{ fontWeight: 600 }}>{t("widgets.toggleDisableBranding")}</span>
              <input type="checkbox" checked={draft.disableBranding} onChange={(e) => update("disableBranding", e.target.checked)} />
            </label>
          </div>

          <div className="card" style={{ marginTop: "1rem" }}>
            <div className="row row--between">
              <div className="card__title" style={{ margin: 0 }}>{t("widgets.embedTitle")}</div>
              <button
                className="btn btn--soft btn--sm"
                onClick={() => {
                  navigator.clipboard?.writeText(embed);
                  setCopied(true);
                  toast(t("widgets.toastEmbedCopied"));
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? t("widgets.copied") : t("common.copy")}
              </button>
            </div>
            <pre className="wd__code">{embed}</pre>
            <p className="muted small">{t("widgets.embedHint")}</p>
          </div>
        </div>

        {/* preview */}
        <div className="card" style={{ alignSelf: "start", position: "sticky", top: "74px" }}>
          <div className="card__title">{t("widgets.livePreviewType", { type: draft.type })}</div>
          <div className="wd__preview">
            {previewReviews.length === 0 ? (
              <p className="muted small">{t("widgets.noReviews")}</p>
            ) : draft.type === "carousel" && (
              <div className="wd__carousel">
                {previewReviews.slice(0, 2).map((r) => (
                  <div key={r.id} className="wd__card">
                    <Stars rating={r.rating} max={r.maxRating} />
                    <p className="small">“{r.text.slice(0, 90)}…”</p>
                    <span className="muted small">{t("widgets.attributionOn", { name: r.reviewerName, source: r.source })}</span>
                  </div>
                ))}
              </div>
            )}

            {draft.type === "grid" && (
              <div className="wd__grid">
                {previewReviews.map((r) => (
                  <div key={r.id} className="wd__card">
                    <Stars rating={r.rating} max={r.maxRating} />
                    <p className="small">“{r.text.slice(0, 70)}…”</p>
                    <span className="muted small">{t("widgets.attribution", { name: r.reviewerName })}</span>
                  </div>
                ))}
              </div>
            )}

            {draft.type === "popup" && (
              <div className="wd__popup">
                <div className="wd__popupIcon">⭐</div>
                <div>
                  <b className="small">{t("widgets.popupReview", { name: r0(previewReviews)?.reviewerName ?? "" })}</b>
                  <div><Stars rating={r0(previewReviews)?.rating ?? 5} max={r0(previewReviews)?.maxRating ?? 5} /></div>
                  <span className="muted small">“{r0(previewReviews)?.text.slice(0, 60)}…”</span>
                </div>
              </div>
            )}

            {draft.type === "badge" && (
              <div className="wd__badge">
                <span style={{ fontSize: 18 }}>⭐</span>
                <b>4.8</b>
                <span className="muted small">{t("widgets.badgeLine", { n: reviews.length })}</span>
              </div>
            )}

            {draft.showLeaveReview && (
              <button className="btn btn--brand btn--sm" style={{ alignSelf: "center" }} onClick={() => toast(t("widgets.toastLeaveReview"))}>
                {t("widgets.leaveReviewBtn")}
              </button>
            )}
            {!draft.disableBranding && (
              <span className="muted small" style={{ textAlign: "center" }}>Powered by Megaboa</span>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .wd__types { display: grid; grid-template-columns: repeat(4, 1fr); gap: .5rem; }
        .wd__type { display: flex; flex-direction: column; gap: .15rem; align-items: flex-start; border: 1.5px solid var(--ds-main-border); background: #fff; border-radius: var(--ds-corners); padding: .6rem .7rem; cursor: pointer; font-size: 13px; text-align: left; }
        .wd__type.is-on { border-color: var(--brand); background: var(--brand-tint); }
        .wd__code { background: #14170f; color: #c9e6a4; border-radius: var(--ds-corners); padding: .8rem .9rem; font-size: 12px; overflow-x: auto; margin: .6rem 0 .4rem; line-height: 1.5; }
        .wd__preview { min-height: 320px; display: flex; flex-direction: column; gap: .9rem; background: repeating-linear-gradient(45deg, #fbfcf9, #fbfcf9 12px, #f5f7f1 12px, #f5f7f1 24px); border-radius: var(--ds-corners); padding: 1.2rem; }
        .wd__carousel { display: grid; grid-template-columns: 1fr 1fr; gap: .7rem; }
        .wd__grid { display: grid; grid-template-columns: 1fr 1fr; gap: .7rem; }
        .wd__card { background: #fff; border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: .7rem .8rem; display: flex; flex-direction: column; gap: .35rem; box-shadow: var(--shadow-sm); }
        .wd__popup { display: flex; gap: .7rem; background: #fff; border-radius: 14px; box-shadow: var(--shadow-md); padding: .8rem 1rem; align-items: center; max-width: 340px; }
        .wd__popupIcon { font-size: 22px; }
        .wd__badge { display: inline-flex; align-items: center; gap: .5rem; background: #fff; border: 1px solid var(--ds-main-border); border-radius: 999px; padding: .45rem 1rem; box-shadow: var(--shadow-sm); align-self: center; font-size: 15px; }
        @media (max-width: 900px) { .grid--2 { grid-template-columns: 1fr !important; } .wd__types { grid-template-columns: repeat(2, 1fr); } }
      `}</style>
    </div>
  );
}

function r0(list: { reviewerName: string; rating: number; maxRating: 5 | 10; text: string }[]) {
  return list[0];
}
