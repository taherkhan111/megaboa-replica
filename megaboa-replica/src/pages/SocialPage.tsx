import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

const POST_TYPES: { id: SocialPostType; icon: string; desc: string }[] = [
  { id: "Post", icon: "📝", desc: "Single image + caption" },
  { id: "Reel", icon: "🎬", desc: "Vertical short video" },
  { id: "Story", icon: "📱", desc: "Full-screen, 24h" },
  { id: "Carousel", icon: "🗂️", desc: "Multiple images" },
];

const PLATFORMS: { id: SocialPlatform; icon: string; color: string }[] = [
  { id: "Facebook", icon: "f", color: "#1877f2" },
  { id: "Instagram", icon: "◎", color: "#e1306c" },
  { id: "Google", icon: "G", color: "#4285f4" },
];

const MEDIA = ["☕", "🥐", "🌇", "🍪", "🌿", "👨‍🍳"];

const STEPS = ["Type", "Platforms", "Media", "Description", "Schedule"] as const;

export default function SocialPage() {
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
      toast("Post deleted");
    },
  });

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Social</h1>
          <p className="muted">Publish to Facebook, Instagram and Google — one composer, per-platform rules built in.</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tabs__tab ${tab === "create" ? "is-active" : ""}`} onClick={() => setTab("create")}>
          Create
        </button>
        <button className={`tabs__tab ${tab === "posts" ? "is-active" : ""}`} onClick={() => setTab("posts")}>
          Posts <span className="badge" style={{ marginLeft: 4 }}>{posts.length}</span>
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
              <b>No posts yet</b>
              <p className="muted small">Drafts, scheduled and published posts will appear here.</p>
              <button className="btn btn--brand btn--sm" onClick={() => setTab("create")}>Create your first post</button>
            </div>
          ) : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <table className="ct__table">
                <thead>
                  <tr><th>Post</th><th>Type</th><th>Platforms</th><th>Status</th><th>Date</th><th></th></tr>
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
                                <span className="small muted">Delete?</span>
                                <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(p.id)}>Yes</button>
                                <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>No</button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td><span className="badge">{p.type}</span></td>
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
                          {p.status}
                        </span>
                        {p.error && <div className="small" style={{ color: "var(--ds-danger)", maxWidth: 220 }}>{p.error}</div>}
                      </td>
                      <td className="muted small">{p.date}</td>
                      <td>
                        <div className="row" style={{ justifyContent: "flex-end" }}>
                          <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(p.id)}>Delete</button>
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
      toast(scheduled ? "Post scheduled ✓" : "Post published ✓");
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
            <b className="small">Sharing review from {sharedReview.reviewer} ⭐{sharedReview.rating}</b>
            <span className="small muted">Caption pre-filled — edit freely before publishing.</span>
          </div>
        )}
        <div className="stepbar">
          {STEPS.map((s, i) => (
            <div key={s} className={`stepbar__i ${i === step ? "is-active" : ""} ${i < step ? "is-done" : ""}`}>
              {i + 1}. {s}
            </div>
          ))}
        </div>

        {step === 0 && (
          <div className="soc__grid">
            {POST_TYPES.map((t) => (
              <button key={t.id} className={`soc__card ${type === t.id ? "is-on" : ""}`} onClick={() => setType(t.id)}>
                <span style={{ fontSize: 24 }}>{t.icon}</span>
                <b>{t.id}</b>
                <span className="small muted">{t.desc}</span>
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
            <p className="muted small">TikTok is available through the share flow (private/duet/stitch/disclosure options).</p>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="card__title" style={{ marginTop: 0 }}>Media</div>
            <div className="soc__media">
              {MEDIA.map((m) => (
                <button key={m} className={`soc__mediaBtn ${media === m ? "is-on" : ""}`} onClick={() => setMedia(m)}>
                  {m}
                </button>
              ))}
            </div>
            <p className="muted small">
              Drag & drop or pick a placeholder — in the real app this is the strict per-platform upload
              (JPEG/PNG, aspect ratio checked per selected platform).
            </p>
            <div className="soc__specs">
              {platforms.map((p) => (
                <div key={p} className="small"><b>{p}:</b> needs {PLATFORM_SPECS[p].ratio}</div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="field">
              <label>Description</label>
              <textarea
                className="textarea"
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write your caption… use {{reviewerName}} and {{comment}} when sharing a review."
              />
              <div className={`wb__seoCounter ${description.length > 2200 ? "is-over" : ""}`}>
                {description.length} characters — Facebook caps at 63,206, Instagram at 2,200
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
                ✦ AI suggest
              </button>
              <button
                className="btn btn--ghost btn--sm"
                onClick={() => navigator.clipboard?.writeText(description)}
              >
                Copy
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <div className="row" style={{ gap: ".6rem", marginBottom: ".9rem" }}>
              <label className={`radio ${schedule === "now" ? "is-on" : ""}`} style={{ flex: 1 }}>
                <input type="radio" checked={schedule === "now"} onChange={() => setSchedule("now")} />
                <span><b>Publish now</b></span>
              </label>
              <label className={`radio ${schedule === "later" ? "is-on" : ""}`} style={{ flex: 1 }}>
                <input type="radio" checked={schedule === "later"} onChange={() => setSchedule("later")} />
                <span><b>Schedule</b></span>
              </label>
            </div>
            {schedule === "later" && (
              <div className="field" style={{ maxWidth: 220 }}>
                <label>Date</label>
                <input className="input" type="date" value={scheduleDate} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setScheduleDate(e.target.value)} />
              </div>
            )}
            <div className="previewbox" style={{ marginTop: "1rem" }}>
              <span><b>{type}</b> → {platforms.join(", ") || "no platform"}</span>
              <span className="muted">{schedule === "later" ? `Scheduled for ${scheduleDate}` : "Publishes immediately"}</span>
              <span className="muted">{description.slice(0, 140) || "No description"}</span>
              {type === "Story" && platforms.includes("Google") && (
                <span style={{ color: "var(--ds-danger)" }}>⚠ Google doesn't support stories — this will fail with P03.</span>
              )}
            </div>
          </div>
        )}

        <div className="row row--between" style={{ marginTop: "1.1rem" }}>
          <button className="btn btn--ghost" onClick={() => (step === 0 ? onDone() : setStep(step - 1))}>
            {step === 0 ? "Cancel" : "← Back"}
          </button>
          {step < STEPS.length - 1 ? (
            <button className="btn btn--brand" disabled={!canNext} onClick={() => setStep(step + 1)}>Next →</button>
          ) : (
            <button className="btn btn--brand" disabled={saveMutation.isPending} onClick={publish}>
              {saveMutation.isPending ? "Publishing…" : schedule === "later" ? "Schedule post →" : "Publish now →"}
            </button>
          )}
        </div>
      </div>

      {/* live preview */}
      <div className="card" style={{ alignSelf: "start", position: "sticky", top: 74 }}>
        <div className="card__title">Preview · {type}</div>
        <div className="soc__phone">
          <div className="soc__phoneHead">
            <span className="soc__phoneAvatar">☀️</span>
            <div>
              <b className="small">{businessName()}</b>
              <div className="muted" style={{ fontSize: 11 }}>{platforms[0] ?? "—"} · now</div>
            </div>
          </div>
          <div className="soc__phoneMedia">{media}</div>
          <div className="small" style={{ padding: ".6rem .7rem", whiteSpace: "pre-wrap" }}>
            {description || <span className="muted">Your caption will appear here…</span>}
          </div>
          <div className="soc__phoneActions small muted">♡ Like · 💬 Comment · ↗ Share</div>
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
