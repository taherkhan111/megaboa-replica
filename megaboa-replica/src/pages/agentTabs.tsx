import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  apiDeleteLibraryPhoto,
  apiDeleteTopic,
  apiGetActivities,
  apiGetArticles,
  apiGetLibrary,
  apiGetTopics,
  apiMoveTopic,
  apiSaveArticle,
  apiSaveLibraryPhoto,
  apiSaveTopic,
} from "../lib/agentApi";
import { businessSlug } from "../lib/scope";
import type { AgentArticle, AgentId, AgentTopic } from "../types";
import { Spinner, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";

/* ---------------- Feed (AI activities) ---------------- */

const AGENT_LABEL: Record<string, string> = {
  seo: "aiagent.agentSeoTitle",
  social: "aiagent.agentSocialTitle",
  geo: "aiagent.agentGeoTitle",
};
const KIND_LABEL: Record<string, string> = {
  reply: "aiagent.kindReply",
  share: "aiagent.kindShare",
  article: "aiagent.kindArticle",
};

export function FeedTab({ agent }: { agent?: AgentId }) {
  const { t } = useTranslation();
  const { data: activities = [], isLoading } = useQuery({
    queryKey: ["agentActivities"],
    queryFn: apiGetActivities,
  });
  const list = agent ? activities.filter((a) => a.agent === agent) : activities;

  if (isLoading) return <Spinner label={t("aiagent.loadingFeed")} />;
  if (list.length === 0) {
    const titleKey = agent === "seo"
      ? "aiagent.emptyFeedSeoTitle"
      : agent === "social"
        ? "aiagent.emptyFeedSocialTitle"
        : agent === "geo"
          ? "aiagent.emptyFeedGeoTitle"
          : "aiagent.emptyFeedDefaultTitle";
    const descKey = agent === "seo"
      ? "aiagent.emptyFeedSeoDesc"
      : agent === "social"
        ? "aiagent.emptyFeedSocialDesc"
        : agent === "geo"
          ? "aiagent.emptyFeedGeoDesc"
          : "aiagent.emptyFeedDefaultDesc";
    return (
      <div className="card" style={{ textAlign: "center", padding: "2.5rem 1.5rem" }}>
        <div style={{ fontSize: 30 }}>🤖</div>
        <h3 style={{ fontSize: 17, margin: "0.5rem 0 0.3rem" }}>{t(titleKey)}</h3>
        <p className="small muted" style={{ maxWidth: 460, margin: "0 auto" }}>{t(descKey)}</p>
      </div>
    );
  }

  return (
    <div className="grid" style={{ marginTop: "1rem" }}>
      {list.map((a) => (
        <div className="card" key={a.id}>
          <div className="row row--between wrap" style={{ gap: ".5rem" }}>
            <div className="row" style={{ gap: ".5rem" }}>
              <span className="badge badge--brand">{t(AGENT_LABEL[a.agent])}</span>
              <span className="badge">{t(KIND_LABEL[a.kind])}</span>
            </div>
            <span className="small muted">{new Date(a.date).toLocaleString()}</span>
          </div>
          <div className="card__title" style={{ marginTop: ".7rem" }}>{a.title}</div>
          <p className="small muted" style={{ margin: "0 0 .4rem" }}>
            <b>{a.kind === "reply" ? t("aiagent.fieldReviewText") : a.kind === "share" ? t("aiagent.fieldSourceReview") : t("aiagent.fieldArticle")}</b> — {a.detail}
          </p>
          <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{a.result}</p>
          <div className="row" style={{ marginTop: ".7rem", gap: ".4rem" }}>
            <span className={`badge ${a.status === "completed" ? "badge--green" : "badge--red"}`}>
              {a.status === "completed" ? t("aiagent.statusCompleted") : t("aiagent.statusFailed")}
            </span>
            {a.kind === "reply" && <a className="badge badge--blue" href="/reviews" style={{ textDecoration: "none" }}>{t("aiagent.viewReview")}</a>}
            {a.kind === "share" && <a className="badge badge--blue" href="/social" style={{ textDecoration: "none" }}>{t("aiagent.socialPost")}</a>}
            {a.kind === "article" && <a className="badge badge--blue" href="/ai-agent#publish" style={{ textDecoration: "none" }}>{t("aiagent.viewBlog")}</a>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Topics (GEO) ---------------- */

const emptyTopic = (): AgentTopic => ({ id: `tp_${Date.now()}`, title: "", description: "" });

export function TopicsTab() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: topics = [], isLoading } = useQuery({ queryKey: ["agentTopics"], queryFn: apiGetTopics });
  const [editing, setEditing] = useState<AgentTopic | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [ack, setAck] = useState(false);

  const setList = (list: AgentTopic[]) => {
    queryClient.cancelQueries({ queryKey: ["agentTopics"] });
    queryClient.setQueryData(["agentTopics"], list);
  };

  const saveMutation = useMutation({ mutationFn: apiSaveTopic, onSuccess: (l) => { setList(l); setEditing(null); toast(t("aiagent.topicSaved")); } });
  const deleteMutation = useMutation({ mutationFn: apiDeleteTopic, onSuccess: (l) => { setList(l); setDeleteId(null); setAck(false); toast(t("aiagent.topicRemoved")); } });
  const moveMutation = useMutation({ mutationFn: ({ id, dir }: { id: string; dir: -1 | 1 }) => apiMoveTopic(id, dir), onSuccess: setList });

  if (isLoading) return <Spinner label={t("aiagent.loadingTopics")} />;

  const exists = topics.some((topic) => topic.id === editing?.id);

  return (
    <div>
      {topics.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "2.5rem 1.5rem", marginTop: "1rem" }}>
          <div style={{ fontSize: 30 }}>🗂️</div>
          <h3 style={{ fontSize: 17, margin: "0.5rem 0 0.3rem" }}>{t("aiagent.topicsEmptyTitle")}</h3>
          <p className="small muted" style={{ maxWidth: 460, margin: "0 auto 1rem" }}>
            {t("aiagent.topicsEmptyDesc")}
          </p>
          <button className="btn btn--brand" onClick={() => setEditing(emptyTopic())}>{t("aiagent.newTopic")}</button>
        </div>
      ) : (
        <>
          <div className="row row--between wrap" style={{ margin: "1rem 0 .8rem" }}>
            <p className="muted small" style={{ margin: 0 }}>{t("aiagent.topicsManageDesc")}</p>
            <button className="btn btn--brand btn--sm" onClick={() => setEditing(emptyTopic())}>{t("aiagent.newTopicPlus")}</button>
          </div>
          <div className="grid">
        {topics.map((topic, i) => (
          <div className="card" key={topic.id}>
            <div className="row row--between">
              <b style={{ fontSize: 15 }}>{topic.title}</b>
              <span className="small muted">#{i + 1}</span>
            </div>
            <p className="small muted" style={{ margin: ".4rem 0 .7rem" }}>{topic.description}</p>
            <div className="row" style={{ gap: ".35rem" }}>
              <button className="btn btn--soft btn--sm" disabled={i === 0} onClick={() => moveMutation.mutate({ id: topic.id, dir: -1 })}>↑</button>
              <button className="btn btn--soft btn--sm" disabled={i === topics.length - 1} onClick={() => moveMutation.mutate({ id: topic.id, dir: 1 })}>↓</button>
              <button className="btn btn--soft btn--sm" onClick={() => { setEditing({ ...topic }); setAck(false); }}>{t("common.edit")}</button>
              <button className="btn btn--ghost btn--sm" onClick={() => { setDeleteId(topic.id); setAck(false); }}>{t("common.remove")}</button>
            </div>
            {deleteId === topic.id && (
              <div style={{ marginTop: ".7rem", borderTop: "1px solid var(--ds-main-border)", paddingTop: ".7rem" }}>
                <b className="small">{t("aiagent.removeTopic")}</b>
                <p className="small muted" style={{ margin: ".3rem 0 .5rem" }}>
                  {t("aiagent.removeTopicConfirm")}
                </p>
                <label className="row small" style={{ gap: ".45rem", marginBottom: ".5rem" }}>
                  <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                  {t("aiagent.removeTopicAck")}
                </label>
                <div className="row" style={{ gap: ".4rem" }}>
                  <button className="btn btn--danger btn--sm" disabled={!ack} onClick={() => deleteMutation.mutate(topic.id)}>{t("common.remove")}</button>
                  <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.cancel")}</button>
                </div>
              </div>
            )}
          </div>
        ))}
          </div>
        </>
      )}

      {editing && (
        <Overlay onClose={() => setEditing(null)}>
          <h2 style={{ fontSize: 19 }}>{exists ? t("aiagent.editTopic") : t("aiagent.createTopic")}</h2>
          <p className="small muted" style={{ marginTop: "-.4rem" }}>
            {exists
              ? t("aiagent.editTopicDesc")
              : t("aiagent.createTopicDesc")}
          </p>
          <div className="ct__form">
            <div className="field">
              <label>{t("aiagent.titleLabel")}</label>
              <input className="input" value={editing.title} placeholder={t("aiagent.topicTitlePlaceholder")}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <div className="field">
              <label>{t("aiagent.descLabel")}</label>
              <textarea className="textarea" rows={3} value={editing.description}
                placeholder={t("aiagent.topicDescPlaceholder")}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem", gap: ".5rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>{t("common.cancel")}</button>
            <button className="btn btn--brand" disabled={!editing.title.trim()}
              onClick={() => saveMutation.mutate(editing)}>
              {saveMutation.isPending ? t("common.saving") : t("aiagent.saveTopic")}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

/* ---------------- Publish (GEO: domain + articles) ---------------- */

export function PublishTab() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: articles = [], isLoading } = useQuery({ queryKey: ["agentArticles"], queryFn: apiGetArticles });
  const [viewing, setViewing] = useState<AgentArticle | null>(null);
  const [hideId, setHideId] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  const [mode, setMode] = useState<"hosted" | "custom">("hosted");
  const slug = businessSlug();

  const setList = (list: AgentArticle[]) => {
    queryClient.cancelQueries({ queryKey: ["agentArticles"] });
    queryClient.setQueryData(["agentArticles"], list);
  };
  const saveMutation = useMutation({ mutationFn: apiSaveArticle, onSuccess: (l) => { setList(l); setHideId(null); setAck(false); toast(t("aiagent.articleUpdated")); } });

  const statusLabel = (status: string) =>
    status === "Published" ? t("aiagent.statusPublished")
      : status === "Pending" ? t("aiagent.statusPendingArticle")
        : status === "Hidden" ? t("aiagent.statusHidden")
          : status;

  const embed = `<script src="https://embed.megaboa.io/articles.js" data-business="${slug}"></script>`;

  return (
    <div className="grid" style={{ marginTop: "1rem" }}>
      <div className="card">
        <div className="card__title">{t("aiagent.publishWhereTitle")}</div>
        <label className="row row--between lk__toggle">
          <span>
            <b className="small">{t("aiagent.hostedDomain")}</b>
            <span className="small muted" style={{ display: "block" }}>{t("aiagent.hostedDomainDesc")}</span>
          </span>
          <input type="radio" name="pubmode" checked={mode === "hosted"} onChange={() => setMode("hosted")} />
        </label>
        <label className="row row--between lk__toggle">
          <span>
            <b className="small">{t("aiagent.customDomain")}</b>
            <span className="small muted" style={{ display: "block" }}>{t("aiagent.customDomainDesc")}</span>
          </span>
          <input type="radio" name="pubmode" checked={mode === "custom"} onChange={() => setMode("custom")} />
        </label>
        <p className="small muted" style={{ marginTop: ".6rem" }}>
          {mode === "hosted"
            ? <>{t("aiagent.pubHostedBefore")}<b>{`blog.${slug}.megaboa.site`}</b>.</>
            : <>{t("aiagent.pubCustomBefore")}<b>blog</b> → <b>sites.megaboa.io</b>{t("aiagent.pubCustomAfter")}</>}
        </p>

        <div style={{ marginTop: "1rem", borderTop: "1px solid var(--ds-main-border)", paddingTop: ".9rem" }}>
          <div className="card__title">{t("aiagent.embedTitle")}</div>
          <p className="small muted" style={{ margin: "0 0 .5rem" }}>
            {t("aiagent.embedDesc")}
          </p>
          <code className="small" style={{ display: "block", background: "var(--ds-primary-5)", padding: ".6rem .7rem", borderRadius: 6, wordBreak: "break-all" }}>
            {embed}
          </code>
          <button className="btn btn--soft btn--sm" style={{ marginTop: ".5rem" }}
            onClick={() => {
              navigator.clipboard?.writeText(embed).catch(() => {});
              toast(t("aiagent.codeCopied"));
            }}>
            {t("aiagent.copyCode")}
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card__title">{t("aiagent.articlesTitle")}</div>
        {isLoading ? (
          <Spinner label={t("aiagent.loadingArticles")} />
        ) : articles.length === 0 ? (
          <div style={{ textAlign: "center", padding: "1.5rem 0" }}>
            <div style={{ fontSize: 26 }}>📝</div>
            <b className="small">{t("aiagent.noArticlesYet")}</b>
            <p className="small muted" style={{ margin: ".3rem 0 0" }}>
              {t("aiagent.emptyFeedGeoDesc")}
            </p>
          </div>
        ) : (
          <table className="ct__table">
            <thead>
              <tr><th>{t("aiagent.fieldArticle")}</th><th>{t("common.status")}</th><th>{t("common.date")}</th><th></th></tr>
            </thead>
            <tbody>
              {articles.map((a) => (
                <tr key={a.id}>
                  <td>
                    <b>{a.title}</b>
                    <div className="small muted">{a.description}</div>
                    {hideId === a.id && (
                      <div style={{ marginTop: ".5rem", maxWidth: 380 }}>
                        <b className="small">{t("aiagent.doNotPublish")}</b>
                        <p className="small muted" style={{ margin: ".25rem 0 .4rem" }}>
                          {t("aiagent.doNotPublishDesc")}
                        </p>
                        <label className="row small" style={{ gap: ".45rem", marginBottom: ".5rem" }}>
                          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                          {t("aiagent.iUnderstandConfirm")}
                        </label>
                        <div className="row" style={{ gap: ".4rem" }}>
                          <button className="btn btn--danger btn--sm" disabled={!ack}
                            onClick={() => saveMutation.mutate({ ...a, status: "Hidden" })}>{t("aiagent.skipPublishing")}</button>
                          <button className="btn btn--ghost btn--sm" onClick={() => setHideId(null)}>{t("common.cancel")}</button>
                        </div>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${a.status === "Published" ? "badge--green" : a.status === "Pending" ? "badge--blue" : ""}`}>
                      {statusLabel(a.status)}
                    </span>
                  </td>
                  <td className="small muted">{a.date}</td>
                  <td>
                    <div className="row" style={{ justifyContent: "flex-end", gap: ".35rem" }}>
                      <button className="btn btn--soft btn--sm" onClick={() => setViewing(a)}>{t("aiagent.viewArticle")}</button>
                      {a.status === "Pending" && (
                        <button className="btn btn--brand btn--sm" onClick={() => saveMutation.mutate({ ...a, status: "Published" })}>{t("aiagent.publishBtn")}</button>
                      )}
                      {a.status !== "Hidden" && (
                        <button className="btn btn--ghost btn--sm" onClick={() => { setHideId(a.id); setAck(false); }}>{t("aiagent.dontPublish")}</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {viewing && (
        <Overlay onClose={() => setViewing(null)}>
          <span className="badge badge--brand">{statusLabel(viewing.status)}</span>
          <h2 style={{ fontSize: 20, margin: ".5rem 0 .2rem" }}>{viewing.title}</h2>
          <p className="small muted" style={{ marginTop: 0 }}>{viewing.description} · {viewing.date}</p>
          {viewing.sections.map((s, i) => (
            <div key={i} style={{ marginTop: ".8rem" }}>
              <b style={{ fontSize: 14.5 }}>{s.title}</b>
              <p className="small" style={{ margin: ".3rem 0 0", lineHeight: 1.65 }}>{s.text}</p>
            </div>
          ))}
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1.2rem" }}>
            <button className="btn btn--ghost" onClick={() => setViewing(null)}>{t("common.close")}</button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

/* ---------------- Library (GEO covers) ---------------- */

export function LibraryTab() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: photos = [], isLoading } = useQuery({ queryKey: ["agentLibrary"], queryFn: apiGetLibrary });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const setList = (list: typeof photos) => {
    queryClient.cancelQueries({ queryKey: ["agentLibrary"] });
    queryClient.setQueryData(["agentLibrary"], list);
  };
  const deleteMutation = useMutation({ mutationFn: apiDeleteLibraryPhoto, onSuccess: (l) => { setList(l); setDeleteId(null); toast(t("aiagent.photoDeleted")); } });
  const uploadMutation = useMutation({ mutationFn: apiSaveLibraryPhoto, onSuccess: (l) => { setList(l); toast(t("aiagent.photoAdded")); } });

  async function onPick(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!/^image\/(jpeg|png|heic|webp|svg\+xml)$/.test(file.type)) {
      toast(t("aiagent.onlyFormats"));
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast(t("aiagent.maxSize"));
      return;
    }
    try {
      const src = await shrinkToSquare(file);
      uploadMutation.mutate({ id: `lp_${Date.now()}`, src, used: false, addedAt: new Date().toISOString().slice(0, 10) });
    } catch {
      toast(t("aiagent.uploadFailed"));
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  const unused = photos.filter((p) => !p.used).length;

  return (
    <div style={{ marginTop: "1rem" }}>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/heic,image/webp" style={{ display: "none" }}
        onChange={(e) => onPick(e.target.files)} />
      <div
        className="card"
        style={{ textAlign: "center", padding: "1.6rem", border: "2px dashed var(--ds-main-border)", cursor: "pointer" }}
        onClick={() => fileRef.current?.click()}
      >
        <div style={{ fontSize: 24 }}>⬆️</div>
        <b className="small">{t("aiagent.dropPhotos")}</b>
        <p className="small muted" style={{ margin: ".3rem 0 0" }}>
          {t("aiagent.dropHint")}
        </p>
      </div>

      {photos.length > 0 && (
        <p className="small muted" style={{ margin: ".9rem 0 .5rem" }}>
          {unused === 0
            ? t("aiagent.allPhotosUsed")
            : t("aiagent.unusedPhotos", { unused, total: photos.length })}
        </p>
      )}

      {isLoading ? (
        <Spinner label={t("aiagent.loadingLibrary")} />
      ) : photos.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "2rem 1.5rem" }}>
          <div style={{ fontSize: 28 }}>🖼️</div>
          <b className="small">{t("aiagent.noPhotosYet")}</b>
          <p className="small muted" style={{ margin: ".3rem 0 0" }}>
            {t("aiagent.noPhotosDesc")}
          </p>
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
          {photos.map((p) => (
            <div key={p.id} className="card" style={{ padding: ".6rem" }}>
              <div style={{ position: "relative" }}>
                <img src={p.src} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 6, display: "block" }} />
                {p.used && <span className="badge badge--green" style={{ position: "absolute", top: 6, left: 6 }}>{t("aiagent.usedBadge")}</span>}
              </div>
              <div className="row row--between" style={{ marginTop: ".45rem" }}>
                <span className="small muted">{p.addedAt}</span>
                <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(p.id)}>{t("common.delete")}</button>
              </div>
              {deleteId === p.id && (
                <div style={{ marginTop: ".5rem", borderTop: "1px solid var(--ds-main-border)", paddingTop: ".5rem" }}>
                  <b className="small">{t("aiagent.deletePhotoQuestion")}</b>
                  <p className="small muted" style={{ margin: ".25rem 0 .5rem" }}>
                    {t("aiagent.deletePhotoDesc")}
                  </p>
                  <div className="row" style={{ gap: ".4rem" }}>
                    <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(p.id)}>{t("common.delete")}</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.cancel")}</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Downscale + center-crop to a 512×512 JPEG so localStorage stays small. */
function shrinkToSquare(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const size = 512;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("no ctx"));
      const min = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.72));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}
