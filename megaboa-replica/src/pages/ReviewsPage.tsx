import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiDeleteReply,
  apiGenerateAiReply,
  apiGetReviews,
  apiReplyToReview,
  apiToggleWidgetVisibility,
} from "../lib/coreApi";
import { Avatar, Spinner, Stars, useToast } from "../components/ui";
import type { Review, ReviewSource } from "../types";

type Tab = "all" | "unreplied";

export default function ReviewsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState<ReviewSource | "all">("all");
  const [minRating, setMinRating] = useState(1);

  const [replyFor, setReplyFor] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);

  const { data: reviews = [], isLoading } = useQuery({ queryKey: ["reviews"], queryFn: apiGetReviews });

  function invalidate(list: Review[]) {
    queryClient.cancelQueries({ queryKey: ["reviews"] });
    queryClient.setQueryData(["reviews"], list);
  }

  const replyMutation = useMutation({
    mutationFn: ({ id, text }: { id: string; text: string }) => apiReplyToReview(id, text),
    onSuccess: (list) => {
      invalidate(list);
      setReplyFor(null);
      setReplyText("");
      toast("Reply published ✓");
    },
    onError: (e) => toast(e.message),
  });

  const deleteReplyMutation = useMutation({
    mutationFn: (id: string) => apiDeleteReply(id),
    onSuccess: (list) => {
      invalidate(list);
      toast("Reply deleted");
    },
  });

  const widgetMutation = useMutation({
    mutationFn: (id: string) => apiToggleWidgetVisibility(id),
    onSuccess: (list) => {
      invalidate(list);
      toast("Widget visibility updated");
    },
  });

  async function generateAiReply(review: Review) {
    setGeneratingFor(review.id);
    try {
      const text = await apiGenerateAiReply(review);
      setReplyFor(review.id);
      setReplyText(text);
    } finally {
      setGeneratingFor(null);
    }
  }

  const counts = useMemo(
    () => ({
      all: reviews.length,
      unreplied: reviews.filter((r) => !r.replied).length,
    }),
    [reviews],
  );

  const visible = useMemo(() => {
    return reviews.filter((r) => {
      if (tab === "unreplied" && r.replied) return false;
      if (source !== "all" && r.source !== source) return false;
      const normalized = r.maxRating === 10 ? r.rating / 2 : r.rating;
      if (normalized < minRating) return false;
      if (search && !r.reviewerName.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [reviews, tab, source, minRating, search]);

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Reviews</h1>
          <p className="muted">Manage customer reviews across all connected platforms.</p>
        </div>
        <button className="btn btn--brand" onClick={() => toast("Review requests — Phase 2")}>
          + Send a review request
        </button>
      </div>

      <div className="tabs">
        <button className={`tabs__tab ${tab === "all" ? "is-active" : ""}`} onClick={() => setTab("all")}>
          All <span className="badge" style={{ marginLeft: 4 }}>{counts.all}</span>
        </button>
        <button className={`tabs__tab ${tab === "unreplied" ? "is-active" : ""}`} onClick={() => setTab("unreplied")}>
          Not replied <span className="badge" style={{ marginLeft: 4 }}>{counts.unreplied}</span>
        </button>
      </div>

      {/* filters */}
      <div className="row wrap rev__filters">
        <input
          className="input"
          style={{ width: 220, height: "2rem" }}
          placeholder="Search reviewer name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="select" style={{ width: 170, height: "2rem" }} value={source} onChange={(e) => setSource(e.target.value as ReviewSource | "all")}>
          <option value="all">All sources</option>
          <option value="Google">Google</option>
          <option value="Facebook">Facebook</option>
          <option value="Private Feedback">Private Feedback</option>
        </select>
        <select className="select" style={{ width: 150, height: "2rem" }} value={minRating} onChange={(e) => setMinRating(Number(e.target.value))}>
          <option value={1}>Any rating</option>
          <option value={3}>3★ and up</option>
          <option value={4}>4★ and up</option>
          <option value={5}>5★ only</option>
        </select>
        {(search || source !== "all" || minRating > 1) && (
          <button
            className="btn btn--ghost btn--sm"
            onClick={() => {
              setSearch("");
              setSource("all");
              setMinRating(1);
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {isLoading ? (
        <Spinner label="Loading reviews…" />
      ) : visible.length === 0 ? (
        <div className="card rev__empty">
          <b>No reviews match your filters</b>
          <span className="muted small">Try clearing the filters, or connect more review sites in Settings → Integrations.</span>
        </div>
      ) : (
        <div className="rev__list">
          {visible.map((r) => (
            <div className="card rev" key={r.id}>
              <div className="row" style={{ alignItems: "flex-start" }}>
                <Avatar name={r.reviewerName} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row row--between wrap">
                    <div className="row">
                      <b>{r.reviewerName}</b>
                      <span className={`badge ${r.source === "Google" ? "badge--blue" : r.source === "Private Feedback" ? "badge--red" : ""}`}>
                        {r.source}
                      </span>
                      {r.replied && <span className="badge badge--green">Replied</span>}
                      {!r.replied && r.source !== "Private Feedback" && <span className="badge">Not replied</span>}
                      {r.hiddenFromWidgets && <span className="badge badge--brand">Hidden from widgets</span>}
                      {r.employee && <span className="badge">👤 {r.employee}</span>}
                    </div>
                    <span className="muted small">{new Date(r.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
                  </div>

                  <div className="row" style={{ margin: "0.35rem 0" }}>
                    <Stars rating={r.rating} max={r.maxRating} />
                    <span className="muted small">{r.maxRating === 10 ? `${r.rating}/10` : `${r.rating}/5`}</span>
                  </div>

                  <p style={{ fontSize: 14.5 }}>{r.text}</p>

                  {r.replied && r.reply && replyFor !== r.id && (
                    <div className="rev__reply">
                      <span className="small muted">Your reply{r.source === "Private Feedback" ? " (sent by email)" : ""}:</span>
                      <p className="small">{r.reply}</p>
                    </div>
                  )}

                  {replyFor === r.id && (
                    <div className="rev__composer">
                      <textarea
                        className="textarea"
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={`Reply to ${r.reviewerName} on ${r.source}…`}
                        autoFocus
                      />
                      <div className="row" style={{ marginTop: "0.5rem" }}>
                        <button
                          className="btn btn--brand btn--sm"
                          disabled={replyText.trim().length === 0 || replyMutation.isPending}
                          onClick={() => replyMutation.mutate({ id: r.id, text: replyText.trim() })}
                        >
                          {replyMutation.isPending ? "Publishing…" : r.source === "Private Feedback" ? "Send email" : "Publish reply"}
                        </button>
                        <button className="btn btn--ghost btn--sm" onClick={() => { setReplyFor(null); setReplyText(""); }}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="row wrap rev__actions">
                    {replyFor !== r.id && (
                      <button
                        className="btn btn--soft btn--sm"
                        disabled={generatingFor === r.id}
                        onClick={() => generateAiReply(r)}
                      >
                        {generatingFor === r.id ? "✦ Generating…" : "✦ Generate AI reply"}
                      </button>
                    )}
                    {!r.replied && replyFor !== r.id && (
                      <button
                        className="btn btn--ghost btn--sm"
                        onClick={() => {
                          setReplyFor(r.id);
                          setReplyText("");
                        }}
                      >
                        Reply manually
                      </button>
                    )}
                    {r.replied && (
                      <button className="btn btn--ghost btn--sm" onClick={() => deleteReplyMutation.mutate(r.id)}>
                        Delete reply
                      </button>
                    )}
                    <button className="btn btn--ghost btn--sm" onClick={() => widgetMutation.mutate(r.id)}>
                      {r.hiddenFromWidgets ? "Show in widgets" : "Hide from widgets"}
                    </button>
                    <button
                      className="btn btn--ghost btn--sm"
                      onClick={() =>
                        navigate("/social", {
                          state: {
                            shareReview: {
                              reviewer: r.reviewerName,
                              comment: r.text,
                              rating: r.rating,
                            },
                          },
                        })
                      }
                    >
                      Share
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <style>{`
        .rev__filters { gap: .6rem; margin: .9rem 0 1rem; }
        .rev__list { display: flex; flex-direction: column; gap: .8rem; }
        .rev__actions { margin-top: .7rem; gap: .45rem; }
        .rev__reply { background: var(--ds-primary-5); border-left: 3px solid var(--brand); border-radius: 6px; padding: .5rem .7rem; margin-top: .6rem; }
        .rev__reply p { margin-top: .2rem; }
        .rev__composer { margin-top: .7rem; }
        .rev__empty { text-align: center; padding: 3rem 1rem; display: flex; flex-direction: column; gap: .4rem; }
        .tabs__tab .badge { vertical-align: middle; }
      `}</style>
    </div>
  );
}
