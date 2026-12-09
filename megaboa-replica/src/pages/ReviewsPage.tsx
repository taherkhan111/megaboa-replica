import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  apiCreateReview,
  apiDeleteReply,
  apiDeleteReview,
  apiGenerateAiReply,
  apiGetReviews,
  apiImportReviews,
  apiReplyToReview,
  apiToggleWidgetVisibility,
  apiUpdateReview,
} from "../lib/coreApi";
import { Avatar, Spinner, Stars, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";
import type { Review, ReviewSource } from "../types";

type Tab = "all" | "unreplied";

type Dialog = "none" | "add" | "import";

type Draft = { reviewerName: string; source: ReviewSource; rating: number; date: string; text: string };

const emptyDraft = (): Draft => ({
  reviewerName: "",
  source: "Google",
  rating: 5,
  date: new Date().toISOString().slice(0, 10),
  text: "",
});

const SAMPLE_CSV = "Reviewer Name,Source,Rating,Date,Text";

const SAMPLE_CSV_FILE = [
  SAMPLE_CSV,
  '"Sample Reviewer",Google,5,2026-01-01,"Great place, loved it!"',
  "Another Customer,Facebook,4,2026-01-02,Friendly and fast",
].join("\n");

export default function ReviewsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<Tab>("all");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState<ReviewSource | "all">("all");
  const [minRating, setMinRating] = useState(1);
  const [dialog, setDialog] = useState<Dialog>("none");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [csvText, setCsvText] = useState("");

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
      toast(t("reviews.replyPublished"));
    },
    onError: (e) => toast(e.message),
  });

  const deleteReplyMutation = useMutation({
    mutationFn: (id: string) => apiDeleteReply(id),
    onSuccess: (list) => {
      invalidate(list);
      toast(t("reviews.replyDeleted"));
    },
  });

  const widgetMutation = useMutation({
    mutationFn: (id: string) => apiToggleWidgetVisibility(id),
    onSuccess: (list) => {
      invalidate(list);
      toast(t("reviews.widgetUpdated"));
    },
  });

  const createMutation = useMutation({
    mutationFn: apiCreateReview,
    onSuccess: (list) => {
      invalidate(list);
      setDialog("none");
      setDraft(null);
      toast(t("reviews.createdToast"));
    },
    onError: (e) => toast(e.message),
  });

  const importMutation = useMutation({
    mutationFn: apiImportReviews,
    onSuccess: ({ list, imported, skipped }) => {
      invalidate(list);
      setDialog("none");
      setCsvText("");
      toast(
        t("reviews.imported", { count: imported }) + (skipped ? t("reviews.skippedSuffix", { count: skipped }) : ""),
      );
    },
    onError: (e) => toast(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Review> }) => apiUpdateReview(id, patch),
    onSuccess: (list) => {
      invalidate(list);
      closeDialog();
      toast(t("reviews.updatedToast"));
    },
    onError: (e) => toast(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDeleteReview(id),
    onSuccess: (list) => {
      invalidate(list);
      toast(t("reviews.deletedToast"));
    },
    onError: (e) => toast(e.message),
  });

  function closeDialog() {
    setDialog("none");
    setDraft(null);
    setEditingId(null);
  }

  function startEdit(r: Review) {
    setEditingId(r.id);
    setDraft({
      reviewerName: r.reviewerName,
      source: r.source,
      rating: r.rating,
      date: r.date.slice(0, 10),
      text: r.text,
    });
    setDialog("add");
  }

  function loadCsvFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  function downloadSample() {
    const url = URL.createObjectURL(new Blob([SAMPLE_CSV_FILE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "megaboa-reviews-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function submitAdd() {
    if (!draft) return;
    if (!draft.reviewerName.trim()) return toast(t("reviews.errName"));
    if (!draft.text.trim()) return toast(t("reviews.errText"));
    const input = {
      reviewerName: draft.reviewerName.trim(),
      source: draft.source,
      rating: draft.rating,
      text: draft.text.trim(),
      date: draft.date,
    };
    if (editingId) updateMutation.mutate({ id: editingId, patch: input });
    else createMutation.mutate(input);
  }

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
          <h1 style={{ fontSize: 26 }}>{t("reviews.title")}</h1>
          <p className="muted">{t("reviews.subtitle")}</p>
        </div>
        <div className="row" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
          <button className="btn btn--ghost" onClick={() => setDialog("import")}>{t("reviews.importCsv")}</button>
          <button className="btn btn--soft" onClick={() => { setEditingId(null); setDraft(emptyDraft()); setDialog("add"); }}>
            {t("reviews.addReview")}
          </button>
          <button className="btn btn--brand" onClick={() => navigate("/reputation/send")}>
            {t("reviews.sendRequest")}
          </button>
        </div>
      </div>

      <div className="tabs">
        <button className={`tabs__tab ${tab === "all" ? "is-active" : ""}`} onClick={() => setTab("all")}>
          {t("reviews.tabAll")} <span className="badge" style={{ marginLeft: 4 }}>{counts.all}</span>
        </button>
        <button className={`tabs__tab ${tab === "unreplied" ? "is-active" : ""}`} onClick={() => setTab("unreplied")}>
          {t("reviews.tabUnreplied")} <span className="badge" style={{ marginLeft: 4 }}>{counts.unreplied}</span>
        </button>
      </div>

      {/* filters */}
      <div className="row wrap rev__filters">
        <input
          className="input"
          style={{ width: 220, height: "2rem" }}
          placeholder={t("reviews.searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="select" style={{ width: 170, height: "2rem" }} aria-label={t("reviews.sourceLabel")} value={source} onChange={(e) => setSource(e.target.value as ReviewSource | "all")}>
          <option value="all">{t("reviews.allSources")}</option>
          <option value="Google">Google</option>
          <option value="Facebook">Facebook</option>
          <option value="Private Feedback">{t("reviews.sourcePrivateFeedback")}</option>
        </select>
        <select className="select" style={{ width: 150, height: "2rem" }} aria-label={t("reviews.ratingLabel")} value={minRating} onChange={(e) => setMinRating(Number(e.target.value))}>
          <option value={1}>{t("reviews.anyRating")}</option>
          <option value={3}>{t("reviews.rating3Up")}</option>
          <option value={4}>{t("reviews.rating4Up")}</option>
          <option value={5}>{t("reviews.rating5Only")}</option>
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
            {t("reviews.clearFilters")}
          </button>
        )}
      </div>

      {isLoading ? (
        <Spinner label={t("reviews.loading")} />
      ) : reviews.length === 0 ? (
        <div className="card rev__empty">
          <b>{t("reviews.emptyTitle")}</b>
          <span className="muted small">{t("reviews.emptyDesc")}</span>
          <div className="row" style={{ justifyContent: "center", gap: "0.6rem", marginTop: "0.7rem" }}>
            <button className="btn btn--brand btn--sm" onClick={() => { setEditingId(null); setDraft(emptyDraft()); setDialog("add"); }}>
              {t("reviews.addReview")}
            </button>
            <button className="btn btn--ghost btn--sm" onClick={() => setDialog("import")}>
              {t("reviews.importCsv")}
            </button>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="card rev__empty">
          <b>{t("reviews.noMatches")}</b>
          <span className="muted small">{t("reviews.noMatchesDesc")}</span>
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
                      {r.replied && <span className="badge badge--green">{t("reviews.replied")}</span>}
                      {!r.replied && r.source !== "Private Feedback" && <span className="badge">{t("reviews.notReplied")}</span>}
                      {r.hiddenFromWidgets && <span className="badge badge--brand">{t("reviews.hiddenFromWidgets")}</span>}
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
                      <span className="small muted">{r.source === "Private Feedback" ? t("reviews.yourReplyEmail") : t("reviews.yourReply")}:</span>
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
                        placeholder={t("reviews.replyPlaceholder", { name: r.reviewerName, source: r.source })}
                        autoFocus
                      />
                      <div className="row" style={{ marginTop: "0.5rem" }}>
                        <button
                          className="btn btn--brand btn--sm"
                          disabled={replyText.trim().length === 0 || replyMutation.isPending}
                          onClick={() => replyMutation.mutate({ id: r.id, text: replyText.trim() })}
                        >
                          {replyMutation.isPending
                            ? t("reviews.publishing")
                            : r.source === "Private Feedback"
                              ? t("reviews.sendEmail")
                              : t("reviews.publishReply")}
                        </button>
                        <button className="btn btn--ghost btn--sm" onClick={() => { setReplyFor(null); setReplyText(""); }}>
                          {t("common.cancel")}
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
                        {generatingFor === r.id ? t("reviews.generating") : t("reviews.generateAiReply")}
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
                        {t("reviews.replyManually")}
                      </button>
                    )}
                    {r.replied && (
                      <button className="btn btn--ghost btn--sm" onClick={() => deleteReplyMutation.mutate(r.id)}>
                        {t("reviews.deleteReply")}
                      </button>
                    )}
                    <button className="btn btn--ghost btn--sm" onClick={() => widgetMutation.mutate(r.id)}>
                      {r.hiddenFromWidgets ? t("reviews.showInWidgets") : t("reviews.hideInWidgets")}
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
                      {t("reviews.share")}
                    </button>
                    <button className="btn btn--ghost btn--sm" onClick={() => startEdit(r)}>
                      {t("reviews.edit")}
                    </button>
                    <button
                      className="btn btn--ghost btn--sm"
                      onClick={() => {
                        if (window.confirm(t("reviews.deleteConfirm", { name: r.reviewerName }))) {
                          deleteMutation.mutate(r.id);
                        }
                      }}
                    >
                      {t("reviews.delete")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* add / edit review dialog */}
      {dialog === "add" && draft && (
        <Overlay onClose={closeDialog}>
          <h2 style={{ fontSize: 19 }}>{editingId ? t("reviews.editReviewTitle") : t("reviews.addReviewTitle")}</h2>
          <div className="rev__form">
            <div className="field">
              <label>{t("reviews.reviewerName")}</label>
              <input
                className="input"
                value={draft.reviewerName}
                onChange={(e) => setDraft({ ...draft, reviewerName: e.target.value })}
                autoFocus
              />
            </div>
            <div className="row">
              <div className="field" style={{ flex: 1 }}>
                <label>{t("reviews.sourceLabel")}</label>
                <select
                  className="select"
                  value={draft.source}
                  onChange={(e) => setDraft({ ...draft, source: e.target.value as ReviewSource })}
                >
                  <option value="Google">Google</option>
                  <option value="Facebook">Facebook</option>
                  <option value="Private Feedback">{t("reviews.sourcePrivateFeedback")}</option>
                </select>
              </div>
              <div className="field" style={{ flex: 1 }}>
                <label>{t("reviews.ratingLabel")}</label>
                <select
                  className="select"
                  value={draft.rating}
                  onChange={(e) => setDraft({ ...draft, rating: Number(e.target.value) })}
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} ★</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>{t("reviews.dateLabel")}</label>
              <input
                className="input"
                type="date"
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("reviews.textLabel")}</label>
              <textarea
                className="textarea"
                rows={4}
                value={draft.text}
                placeholder={t("reviews.textPlaceholder")}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
              />
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem", gap: "0.5rem" }}>
            <button className="btn btn--ghost" onClick={closeDialog}>
              {t("common.cancel")}
            </button>
            <button
              className="btn btn--brand"
              disabled={createMutation.isPending || updateMutation.isPending}
              onClick={submitAdd}
            >
              {createMutation.isPending || updateMutation.isPending ? t("common.saving") : t("reviews.saveReview")}
            </button>
          </div>
        </Overlay>
      )}

      {/* import dialog */}
      {dialog === "import" && (
        <Overlay onClose={() => { setDialog("none"); setCsvText(""); }}>
          <h2 style={{ fontSize: 19 }}>{t("reviews.importTitle")}</h2>
          <p className="muted small">{t("reviews.importHint")}</p>
          <div
            className="rev__drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) loadCsvFile(f);
            }}
          >
            <textarea
              className="textarea"
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={SAMPLE_CSV}
              style={{ fontFamily: "monospace", fontSize: 12.5 }}
            />
            <span className="muted small">{t("reviews.dropHint")}</span>
          </div>
          <div className="row row--between" style={{ marginTop: "0.9rem", gap: "0.5rem", flexWrap: "wrap" }}>
            <div className="row" style={{ gap: "0.4rem" }}>
              <label className="btn btn--ghost btn--sm" style={{ cursor: "pointer" }}>
                {t("reviews.chooseFile")}
                <input
                  type="file"
                  accept=".csv,text/csv"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) loadCsvFile(f);
                    e.target.value = "";
                  }}
                />
              </label>
              <button className="btn btn--ghost btn--sm" onClick={() => setCsvText(SAMPLE_CSV)}>
                {t("reviews.insertHeader")}
              </button>
              <button className="btn btn--ghost btn--sm" onClick={downloadSample}>
                {t("reviews.downloadSample")}
              </button>
            </div>
            <div className="row">
              <button className="btn btn--ghost" onClick={() => { setDialog("none"); setCsvText(""); }}>
                {t("common.cancel")}
              </button>
              <button
                className="btn btn--brand"
                disabled={csvText.trim().length === 0 || importMutation.isPending}
                onClick={() => importMutation.mutate(csvText)}
              >
                {importMutation.isPending ? t("reviews.importing") : t("common.import")}
              </button>
            </div>
          </div>
        </Overlay>
      )}

      <style>{`
        .rev__filters { gap: .6rem; margin: .9rem 0 1rem; }
        .rev__drop { display: flex; flex-direction: column; gap: .35rem; }
        .rev__form { display: flex; flex-direction: column; gap: .8rem; margin-top: .9rem; }
        .rev__form .field { display: flex; flex-direction: column; gap: .3rem; }
        .rev__form label { font-size: 12.5px; font-weight: 600; color: var(--ds-text-2); }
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
