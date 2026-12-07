import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  PLATFORM_SPECS,
  apiDeleteSocialPost,
  apiGetSocialPosts,
  apiSaveSocialPost,
  type SocialPlatform,
  type SocialPost,
  type SocialPostType,
} from "../lib/visibilityApi";
import { Spinner, useToast } from "../components/ui";
import { activeBusiness, businessName, businessSlug, isDemoBusiness } from "../lib/scope";

type Tab = "create" | "posts";

const POST_TYPES: { id: SocialPostType; icon: string; descKey: string }[] = [
  { id: "Post", icon: "📝", descKey: "postDescSingle" },
  { id: "Reel", icon: "🎬", descKey: "postDescReel" },
  { id: "Story", icon: "📱", descKey: "postDescStory" },
  { id: "Carousel", icon: "🗂️", descKey: "postDescCarousel" },
];

const PLATFORMS: { id: SocialPlatform; icon: string; color: string }[] = [
  { id: "Facebook", icon: "f", color: "#1877f2" },
  { id: "Instagram", icon: "◎", color: "#e1306c" },
  { id: "Google", icon: "G", color: "#4285f4" },
];

const MEDIA = ["☕", "🥐", "🌇", "🍪", "🌿", "👨‍🍳"];

const STEPS = ["stepType", "stepPlatforms", "stepMedia", "stepDescription", "stepSchedule"] as const;

export default function SocialPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const location = useLocation();
  /** Review passed in from the Reviews page "Share" button. */
  const sharedReview = (location.state as { shareReview?: { reviewer: string; comment: string; rating: number } } | null)?.shareReview;
  const { data: posts = [], isLoading } = useQuery({ queryKey: ["socialPosts"], queryFn: apiGetSocialPosts });
  const [tab, setTab] = useState<Tab>("create");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: apiDeleteSocialPost,
    onSuccess: (list) => {
      queryClient.setQueryData(["socialPosts"], list);
      setDeleteId(null);
      toast(t("social.toastPostDeleted"));
    },
  });

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("social.title")}</h1>
          <p className="muted">{t("social.subtitle")}</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tabs__tab ${tab === "create" ? "is-active" : ""}`} onClick={() => setTab("create")}>
          {t("social.tabCreate")}
        </button>
        <button className={`tabs__tab ${tab === "posts" ? "is-active" : ""}`} onClick={() => setTab("posts")}>
          {t("social.tabPosts")} <span className="badge" style={{ marginLeft: 4 }}>{posts.length}</span>
        </button>
      </div>

      {tab === "create" && (
        <div style={{ marginTop: "1rem" }}>
          <Composer
            sharedReview={sharedReview}
            onDone={() => {
              setTab("posts");
              queryClient.invalidateQueries({ queryKey: ["socialPosts"] });
            }}
          />
        </div>
      )}

      {tab === "posts" && (
        <div style={{ marginTop: "1rem" }}>
          {isLoading ? (
            <Spinner />
          ) : posts.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "3rem 1rem" }}>
              <b>{t("social.noPosts")}</b>
              <p className="muted small">{t("social.noPostsDesc")}</p>
              <button className="btn btn--brand btn--sm" onClick={() => setTab("create")}>{t("social.createFirst")}</button>
            </div>
          ) : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <table className="ct__table">
                <thead>
                  <tr><th>{t("social.thPost")}</th><th>{t("social.thType")}</th><th>{t("social.thPlatforms")}</th><th>{t("social.thStatus")}</th><th>{t("social.thDate")}</th><th></th></tr>
                </thead>
                <tbody>
                  {posts.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="row" style={{ gap: ".6rem" }}>
                          <span style={{ fontSize: 22 }}>{p.mediaEmoji}</span>
                          <div style={{ maxWidth: 340 }}>
                            <div className="small" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {p.description}
                            </div>
                            {deleteId === p.id && (
                              <div className="row" style={{ marginTop: ".4rem" }}>
                                <span className="small muted">{t("social.deleteConfirm")}</span>
                                <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(p.id)}>{t("common.yes")}</button>
                                <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.no")}</button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td><span className="badge">{t(`social.type${p.type}`)}</span></td>
                      <td>
                        <div className="row" style={{ gap: ".3rem" }}>
                          {p.platforms.map((pl) => (
                            <span key={pl} className="badge badge--blue" title={pl}>
                              {PLATFORMS.find((x) => x.id === pl)?.icon}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${p.status === "Published" ? "badge--green" : p.status === "Failed" ? "" : p.status === "Scheduled" ? "badge--blue" : ""}`}>
                          {t(`social.status${p.status}`)}
                        </span>
                        {p.error && <div className="small" style={{ color: "var(--ds-danger)", maxWidth: 220 }}>{p.error}</div>}
                      </td>
                      <td className="muted small">{p.date}</td>
                      <td>
                        <div className="row" style={{ justifyContent: "flex-end" }}>
                          <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(p.id)}>{t("common.delete")}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------- composer (5-step wizard) ---------------- */

function Composer({ onDone, sharedReview }: { onDone: () => void; sharedReview?: { reviewer: string; comment: string; rating: number } }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const demo = isDemoBusiness();
  const brandTag = businessSlug().replace(/-/g, "");

  const [step, setStep] = useState(sharedReview ? 3 : 0); // sharing a review jumps straight to the caption
  const [type, setType] = useState<SocialPostType>("Post");
  const [platforms, setPlatforms] = useState<SocialPlatform[]>(["Facebook"]);
  const [media, setMedia] = useState(MEDIA[0]);
  const [description, setDescription] = useState(() =>
    sharedReview
      ? `“${sharedReview.comment}” — ${sharedReview.reviewer} ⭐${sharedReview.rating}. Thank you! ☀️ ${demo ? "#SunnyCafe #BrooklynCoffee" : `#${brandTag}`}`
      : "",
  );
  const [schedule, setSchedule] = useState<"now" | "later">("now");
  const [scheduleDate, setScheduleDate] = useState(new Date().toISOString().slice(0, 10));

  const saveMutation = useMutation({
    mutationFn: apiSaveSocialPost,
    onSuccess: (list) => {
      queryClient.setQueryData(["socialPosts"], list);
      const scheduled = schedule === "later";
      toast(scheduled ? t("social.toastScheduled") : t("social.toastPublished"));
      onDone();
    },
  });

  const canNext = useMemo(() => {
    if (step === 0) return true;
    if (step === 1) return platforms.length > 0;
    if (step === 3) return description.trim().length > 0;
    return true;
  }, [step, platforms, description]);

  function publish() {
    // Google rejects stories — mirrors the real per-platform error codes
    const googleStory = type === "Story" && platforms.includes("Google");
    const post: SocialPost = {
      id: `sp_${Date.now()}`,
      type,
      platforms,
      description: description.trim(),
      mediaEmoji: media,
      status: googleStory ? "Failed" : schedule === "later" ? "Scheduled" : "Published",
      date: schedule === "later" ? scheduleDate : new Date().toISOString().slice(0, 10),
      error: googleStory ? "P03 — Google doesn't support Story posts. Remove Google or switch to Post." : undefined,
    };
    saveMutation.mutate(post);
  }

  return (
    <div className="grid grid--2" style={{ gridTemplateColumns: "1fr 340px" }}>
      <div className="card">
        {sharedReview && (
          <div className="soc__shared">
            <b className="small">{t("social.sharedFrom", { name: sharedReview.reviewer, rating: sharedReview.rating })}</b>
            <span className="small muted">{t("social.sharedNote")}</span>
          </div>
        )}
        <div className="stepbar">
          {STEPS.map((s, i) => (
            <div key={s} className={`stepbar__i ${i === step ? "is-active" : ""} ${i < step ? "is-done" : ""}`}>
              {i + 1}. {t(`social.${s}`)}
            </div>
          ))}
        </div>

        {step === 0 && (
          <div className="soc__grid">
            {POST_TYPES.map((pt) => (
              <button key={pt.id} className={`soc__card ${type === pt.id ? "is-on" : ""}`} onClick={() => setType(pt.id)}>
                <span style={{ fontSize: 24 }}>{pt.icon}</span>
                <b>{t(`social.type${pt.id}`)}</b>
                <span className="small muted">{t(`social.${pt.descKey}`)}</span>
              </button>
            ))}
          </div>
        )}

        {step === 1 && (
          <div>
            <div className="soc__grid">
              {PLATFORMS.map((p) => {
                const on = platforms.includes(p.id);
                return (
                  <button
                    key={p.id}
                    className={`soc__card ${on ? "is-on" : ""}`}
                    onClick={() => setPlatforms(on ? platforms.filter((x) => x !== p.id) : [...platforms, p.id])}
                  >
                    <span style={{ fontSize: 24, color: p.color, fontWeight: 800 }}>{p.icon}</span>
                    <b>{p.id}</b>
                    <span className="small muted">{PLATFORM_SPECS[p.id].ratio}</span>
                  </button>
                );
              })}
            </div>
            {platforms.length > 0 && (
              <div className="soc__specs">
                {platforms.map((p) => (
                  <div key={p} className="small">
                    <b>{p}:</b> {PLATFORM_SPECS[p].note} · max {PLATFORM_SPECS[p].max} · {PLATFORM_SPECS[p].ratio}
                  </div>
                ))}
              </div>
            )}
            <p className="muted small">{t("social.tikTokNote")}</p>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="card__title" style={{ marginTop: 0 }}>{t("social.mediaTitle")}</div>
            <div className="soc__media">
              {MEDIA.map((m) => (
                <button key={m} className={`soc__mediaBtn ${media === m ? "is-on" : ""}`} onClick={() => setMedia(m)}>
                  {m}
                </button>
              ))}
            </div>
            <p className="muted small">
              {t("social.mediaNote")}
            </p>
            <div className="soc__specs">
              {platforms.map((p) => (
                <div key={p} className="small"><b>{p}:</b> {t("social.needsRatio", { ratio: PLATFORM_SPECS[p].ratio })}</div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="field">
              <label>{t("social.labelDescription")}</label>
              <textarea
                className="textarea"
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("social.captionPlaceholder")}
              />
              <div className={`wb__seoCounter ${description.length > 2200 ? "is-over" : ""}`}>
                {t("social.captionCounter", { n: description.length })}
              </div>
            </div>
            <div className="row" style={{ gap: ".5rem" }}>
              <button
                className="btn btn--soft btn--sm"
                onClick={() =>
                  setDescription(
                    demo
                      ? "☀️ Morning ritual, sorted. Single-origin espresso, pastries out of the oven at nine, and a seat waiting for you on Atlantic Ave. See you soon! #SunnyCafe #BrooklynCoffee"
                      : `☀️ Something new at ${businessName()}! ${(activeBusiness()?.category ?? "local business").toLowerCase()} news, offers and updates — follow along for more. #${brandTag}`,
                  )
                }
              >
                {t("social.aiSuggest")}
              </button>
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => navigator.clipboard?.writeText(description)}
              >
                {t("common.copy")}
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <div className="row" style={{ gap: ".6rem", marginBottom: ".9rem" }}>
              <label className={`radio ${schedule === "now" ? "is-on" : ""}`} style={{ flex: 1 }}>
                <input type="radio" checked={schedule === "now"} onChange={() => setSchedule("now")} />
                <span><b>{t("social.publishNow")}</b></span>
              </label>
              <label className={`radio ${schedule === "later" ? "is-on" : ""}`} style={{ flex: 1 }}>
                <input type="radio" checked={schedule === "later"} onChange={() => setSchedule("later")} />
                <span><b>{t("social.scheduleLabel")}</b></span>
              </label>
            </div>
            {schedule === "later" && (
              <div className="field" style={{ maxWidth: 220 }}>
                <label>{t("common.date")}</label>
                <input className="input" type="date" value={scheduleDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setScheduleDate(e.target.value)} />
              </div>
            )}
            <div className="previewbox" style={{ marginTop: "1rem" }}>
              <span><b>{t(`social.type${type}`)}</b> → {platforms.join(", ") || t("social.noPlatform")}</span>
              <span className="muted">{schedule === "later" ? t("social.scheduledFor", { date: scheduleDate }) : t("social.publishesImmediately")}</span>
              <span className="muted">{description.slice(0, 140) || t("social.noDescription")}</span>
              {type === "Story" && platforms.includes("Google") && (
                <span style={{ color: "var(--ds-danger)" }}>{t("social.storyWarning")}</span>
              )}
            </div>
          </div>
        )}

        <div className="row row--between" style={{ marginTop: "1.1rem" }}>
          <button className="btn btn--ghost" onClick={() => (step === 0 ? onDone() : setStep(step - 1))}>
            {step === 0 ? t("common.cancel") : t("social.back")}
          </button>
          {step < STEPS.length - 1 ? (
            <button className="btn btn--brand" disabled={!canNext} onClick={() => setStep(step + 1)}>{t("social.nextBtn")}</button>
          ) : (
            <button className="btn btn--brand" disabled={saveMutation.isPending} onClick={publish}>
              {saveMutation.isPending ? t("social.publishing") : schedule === "later" ? t("social.schedulePost") : t("social.publishNowBtn")}
            </button>
          )}
        </div>
      </div>

      {/* live preview */}
      <div className="card" style={{ alignSelf: "start", position: "sticky", top: 74 }}>
        <div className="card__title">{t("social.previewType", { type: t(`social.type${type}`) })}</div>
        <div className="soc__phone">
          <div className="soc__phoneHead">
            <span className="soc__phoneAvatar">☀️</span>
            <div>
              <b className="small">{businessName()}</b>
              <div className="muted" style={{ fontSize: 11 }}>{t("social.phoneMeta", { platform: platforms[0] ?? "—" })}</div>
            </div>
          </div>
          <div className="soc__phoneMedia">{media}</div>
          <div className="small" style={{ padding: ".6rem .7rem", whiteSpace: "pre-wrap" }}>
            {description || <span className="muted">{t("social.captionWillAppear")}</span>}
          </div>
          <div className="soc__phoneActions small muted">{t("social.phoneActions")}</div>
        </div>
      </div>

      <style>{`
        .soc__shared { display: flex; flex-direction: column; gap: .15rem; background: var(--brand-tint); border: 1px solid rgba(106,158,46,.35); border-radius: var(--ds-corners); padding: .6rem .8rem; margin-bottom: .8rem; }
        .soc__grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: .6rem; }
        .soc__card { display: flex; flex-direction: column; align-items: flex-start; gap: .2rem; border: 1.5px solid var(--ds-main-border); background: #fff; border-radius: var(--ds-corners); padding: .8rem .9rem; cursor: pointer; text-align: left; }
        .soc__card.is-on { border-color: var(--brand); background: var(--brand-tint); }
        .soc__specs { background: var(--ds-primary-5); border-radius: var(--ds-corners); padding: .6rem .8rem; display: flex; flex-direction: column; gap: .3rem; margin: .8rem 0; }
        .soc__media { display: flex; gap: .5rem; flex-wrap: wrap; }
        .soc__mediaBtn { width: 58px; height: 58px; font-size: 26px; border: 1.5px solid var(--ds-main-border); background: #fff; border-radius: 12px; cursor: pointer; }
        .soc__mediaBtn.is-on { border-color: var(--brand); background: var(--brand-tint); box-shadow: 0 0 0 2px var(--brand-tint); }
        .soc__phone { border: 1px solid var(--ds-main-border); border-radius: 14px; overflow: hidden; background: #fff; }
        .soc__phoneHead { display: flex; gap: .55rem; align-items: center; padding: .6rem .7rem; }
        .soc__phoneAvatar { width: 30px; height: 30px; border-radius: 50%; background: var(--brand); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 15px; }
        .soc__phoneMedia { background: linear-gradient(135deg, #eef4e4, #fdf6dd); font-size: 64px; text-align: center; padding: 2rem 0; }
        .soc__phoneActions { border-top: 1px solid var(--ds-primary-5); padding: .5rem .7rem; }
        @media (max-width: 900px) { .grid--2 { grid-template-columns: 1fr !important; } }
      `}</style>
    </div>
  );
}
