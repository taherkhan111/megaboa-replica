import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

const AGENT_LABEL: Record<string, string> = { seo: "SEO Agent", social: "Social Agent", geo: "GEO Agent" };
const KIND_LABEL: Record<string, string> = { reply: "Review reply", share: "Social share", article: "Blog article" };

export function FeedTab({ agent }: { agent?: AgentId }) {
  const { data: activities = [], isLoading } = useQuery({
    queryKey: ["agentActivities"],
    queryFn: apiGetActivities,
  });
  const list = agent ? activities.filter((a) => a.agent === agent) : activities;

  if (isLoading) return <Spinner label="Loading feed…" />;
  if (list.length === 0) {
    const title = agent === "seo"
      ? "No AI-generated replies yet"
      : agent === "social"
        ? "No shared content yet"
        : agent === "geo"
          ? "No articles generated yet"
          : "No AI activities found";
    const desc = agent === "seo"
      ? "Your SEO Agent will automatically generate replies to your Google reviews based on the settings you've configured."
      : agent === "social"
        ? "Your Social Agent will automatically share your best reviews on your preferred social media platforms, generating engaging captions to highlight your business."
        : agent === "geo"
          ? "Your GEO Agent will automatically generate articles based on the topics, if you've just enabled it, please allow some time for the first articles to be generated."
          : "Enable your AI agents and their activity will show up here.";
    return (
      <div className="card" style={{ textAlign: "center", padding: "2.5rem 1.5rem" }}>
        <div style={{ fontSize: 30 }}>🤖</div>
        <h3 style={{ fontSize: 17, margin: "0.5rem 0 0.3rem" }}>{title}</h3>
        <p className="small muted" style={{ maxWidth: 460, margin: "0 auto" }}>{desc}</p>
      </div>
    );
  }

  return (
    <div className="grid" style={{ marginTop: "1rem" }}>
      {list.map((a) => (
        <div className="card" key={a.id}>
          <div className="row row--between wrap" style={{ gap: ".5rem" }}>
            <div className="row" style={{ gap: ".5rem" }}>
              <span className="badge badge--brand">{AGENT_LABEL[a.agent]}</span>
              <span className="badge">{KIND_LABEL[a.kind]}</span>
            </div>
            <span className="small muted">{new Date(a.date).toLocaleString()}</span>
          </div>
          <div className="card__title" style={{ marginTop: ".7rem" }}>{a.title}</div>
          <p className="small muted" style={{ margin: "0 0 .4rem" }}>
            <b>{a.kind === "reply" ? "Review Text" : a.kind === "share" ? "Source review" : "Article"}</b> — {a.detail}
          </p>
          <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{a.result}</p>
          <div className="row" style={{ marginTop: ".7rem", gap: ".4rem" }}>
            <span className={`badge ${a.status === "completed" ? "badge--green" : "badge--red"}`}>
              {a.status === "completed" ? "Completed" : "Failed"}
            </span>
            {a.kind === "reply" && <a className="badge badge--blue" href="/reviews" style={{ textDecoration: "none" }}>View Review</a>}
            {a.kind === "share" && <a className="badge badge--blue" href="/social" style={{ textDecoration: "none" }}>Social Post</a>}
            {a.kind === "article" && <a className="badge badge--blue" href="/ai-agent#publish" style={{ textDecoration: "none" }}>View Blog</a>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Topics (GEO) ---------------- */

const emptyTopic = (): AgentTopic => ({ id: `tp_${Date.now()}`, title: "", description: "" });

export function TopicsTab() {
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

  const saveMutation = useMutation({ mutationFn: apiSaveTopic, onSuccess: (l) => { setList(l); setEditing(null); toast("Topic saved ✓"); } });
  const deleteMutation = useMutation({ mutationFn: apiDeleteTopic, onSuccess: (l) => { setList(l); setDeleteId(null); setAck(false); toast("Topic removed"); } });
  const moveMutation = useMutation({ mutationFn: ({ id, dir }: { id: string; dir: -1 | 1 }) => apiMoveTopic(id, dir), onSuccess: setList });

  if (isLoading) return <Spinner label="Loading topics…" />;

  const exists = topics.some((t) => t.id === editing?.id);

  return (
    <div>
      {topics.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "2.5rem 1.5rem", marginTop: "1rem" }}>
          <div style={{ fontSize: 30 }}>🗂️</div>
          <h3 style={{ fontSize: 17, margin: "0.5rem 0 0.3rem" }}>No topics generated yet</h3>
          <p className="small muted" style={{ maxWidth: 460, margin: "0 auto 1rem" }}>
            Enable your GEO Agent to generate a topic strategy for your business. New topics will appear shortly after.
          </p>
          <button className="btn btn--brand" onClick={() => setEditing(emptyTopic())}>New Topic</button>
        </div>
      ) : (
        <>
          <div className="row row--between wrap" style={{ margin: "1rem 0 .8rem" }}>
            <p className="muted small" style={{ margin: 0 }}>Manage the topics GEO Agent uses to generate content.</p>
            <button className="btn btn--brand btn--sm" onClick={() => setEditing(emptyTopic())}>+ New Topic</button>
          </div>
          <div className="grid">
        {topics.map((t, i) => (
          <div className="card" key={t.id}>
            <div className="row row--between">
              <b style={{ fontSize: 15 }}>{t.title}</b>
              <span className="small muted">#{i + 1}</span>
            </div>
            <p className="small muted" style={{ margin: ".4rem 0 .7rem" }}>{t.description}</p>
            <div className="row" style={{ gap: ".35rem" }}>
              <button className="btn btn--soft btn--sm" disabled={i === 0} onClick={() => moveMutation.mutate({ id: t.id, dir: -1 })}>↑</button>
              <button className="btn btn--soft btn--sm" disabled={i === topics.length - 1} onClick={() => moveMutation.mutate({ id: t.id, dir: 1 })}>↓</button>
              <button className="btn btn--soft btn--sm" onClick={() => { setEditing({ ...t }); setAck(false); }}>Edit</button>
              <button className="btn btn--ghost btn--sm" onClick={() => { setDeleteId(t.id); setAck(false); }}>Remove</button>
            </div>
            {deleteId === t.id && (
              <div style={{ marginTop: ".7rem", borderTop: "1px solid var(--ds-main-border)", paddingTop: ".7rem" }}>
                <b className="small">Remove Topic</b>
                <p className="small muted" style={{ margin: ".3rem 0 .5rem" }}>
                  Are you sure you want to delete this topic? This action cannot be undone.
                </p>
                <label className="row small" style={{ gap: ".45rem", marginBottom: ".5rem" }}>
                  <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                  I understand that this action cannot be undone
                </label>
                <div className="row" style={{ gap: ".4rem" }}>
                  <button className="btn btn--danger btn--sm" disabled={!ack} onClick={() => deleteMutation.mutate(t.id)}>Remove</button>
                  <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>Cancel</button>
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
          <h2 style={{ fontSize: 19 }}>{exists ? "Edit Topic" : "Create New Topic"}</h2>
          <p className="small muted" style={{ marginTop: "-.4rem" }}>
            {exists
              ? "Update the topic details to refine the content generated by the GEO Agent."
              : "Add a new topic for the GEO Agent to use when generating content."}
          </p>
          <div className="ct__form">
            <div className="field">
              <label>Title</label>
              <input className="input" value={editing.title} placeholder="Enter a topic title"
                onChange={(e) => setEditing({ ...editing, title: e.target.value })} />
            </div>
            <div className="field">
              <label>Description</label>
              <textarea className="textarea" rows={3} value={editing.description}
                placeholder="Enter a clear and concise description for this topic"
                onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem", gap: ".5rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button className="btn btn--brand" disabled={!editing.title.trim()}
              onClick={() => saveMutation.mutate(editing)}>
              {saveMutation.isPending ? "Saving…" : "Save topic"}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

/* ---------------- Publish (GEO: domain + articles) ---------------- */

export function PublishTab() {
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
  const saveMutation = useMutation({ mutationFn: apiSaveArticle, onSuccess: (l) => { setList(l); setHideId(null); setAck(false); toast("Article updated ✓"); } });

  const embed = `<script src="https://embed.megaboa.io/articles.js" data-business="${slug}"></script>`;

  return (
    <div className="grid" style={{ marginTop: "1rem" }}>
      <div className="card">
        <div className="card__title">Where articles are published</div>
        <label className="row row--between lk__toggle">
          <span>
            <b className="small">Hosted Domain</b>
            <span className="small muted" style={{ display: "block" }}>Use a general web address provided by us for easy setup and management</span>
          </span>
          <input type="radio" name="pubmode" checked={mode === "hosted"} onChange={() => setMode("hosted")} />
        </label>
        <label className="row row--between lk__toggle">
          <span>
            <b className="small">Custom Domain</b>
            <span className="small muted" style={{ display: "block" }}>Use your own domain name for a more personalized web address</span>
          </span>
          <input type="radio" name="pubmode" checked={mode === "custom"} onChange={() => setMode("custom")} />
        </label>
        <p className="small muted" style={{ marginTop: ".6rem" }}>
          {mode === "hosted"
            ? <>Articles go live at <b>blog.{slug}.megaboa.site</b>.</>
            : <>Point your DNS: add a CNAME <b>blog</b> → <b>sites.megaboa.io</b>, then verify from Website → Publish.</>}
        </p>

        <div style={{ marginTop: "1rem", borderTop: "1px solid var(--ds-main-border)", paddingTop: ".9rem" }}>
          <div className="card__title">Embed articles on your website</div>
          <p className="small muted" style={{ margin: "0 0 .5rem" }}>
            Copy and paste this code into your website's HTML, exactly where you want the generated articles to appear.
          </p>
          <code className="small" style={{ display: "block", background: "var(--ds-primary-5)", padding: ".6rem .7rem", borderRadius: 6, wordBreak: "break-all" }}>
            {embed}
          </code>
          <button className="btn btn--soft btn--sm" style={{ marginTop: ".5rem" }}
            onClick={() => {
              navigator.clipboard?.writeText(embed).catch(() => {});
              toast("Code copied to clipboard");
            }}>
            Copy Code
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card__title">Generated articles</div>
        {isLoading ? (
          <Spinner label="Loading articles…" />
        ) : articles.length === 0 ? (
          <div style={{ textAlign: "center", padding: "1.5rem 0" }}>
            <div style={{ fontSize: 26 }}>📝</div>
            <b className="small">No articles generated yet</b>
            <p className="small muted" style={{ margin: ".3rem 0 0" }}>
              Your GEO Agent will automatically generate articles based on the topics, if you've just enabled it, please allow some time for the first articles to be generated.
            </p>
          </div>
        ) : (
          <table className="ct__table">
            <thead>
              <tr><th>Article</th><th>Status</th><th>Date</th><th></th></tr>
            </thead>
            <tbody>
              {articles.map((a) => (
                <tr key={a.id}>
                  <td>
                    <b>{a.title}</b>
                    <div className="small muted">{a.description}</div>
                    {hideId === a.id && (
                      <div style={{ marginTop: ".5rem", maxWidth: 380 }}>
                        <b className="small">Do not publish</b>
                        <p className="small muted" style={{ margin: ".25rem 0 .4rem" }}>
                          If you choose this option, the generated article will not be published on your website. This action cannot be undone, and the article cannot be recovered once skipped.
                        </p>
                        <label className="row small" style={{ gap: ".45rem", marginBottom: ".5rem" }}>
                          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                          I understand and confirm
                        </label>
                        <div className="row" style={{ gap: ".4rem" }}>
                          <button className="btn btn--danger btn--sm" disabled={!ack}
                            onClick={() => saveMutation.mutate({ ...a, status: "Hidden" })}>Skip Publishing</button>
                          <button className="btn btn--ghost btn--sm" onClick={() => setHideId(null)}>Cancel</button>
                        </div>
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${a.status === "Published" ? "badge--green" : a.status === "Pending" ? "badge--blue" : ""}`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="small muted">{a.date}</td>
                  <td>
                    <div className="row" style={{ justifyContent: "flex-end", gap: ".35rem" }}>
                      <button className="btn btn--soft btn--sm" onClick={() => setViewing(a)}>View Article</button>
                      {a.status === "Pending" && (
                        <button className="btn btn--brand btn--sm" onClick={() => saveMutation.mutate({ ...a, status: "Published" })}>Publish</button>
                      )}
                      {a.status !== "Hidden" && (
                        <button className="btn btn--ghost btn--sm" onClick={() => { setHideId(a.id); setAck(false); }}>Don't publish</button>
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
          <span className="badge badge--brand">{viewing.status}</span>
          <h2 style={{ fontSize: 20, margin: ".5rem 0 .2rem" }}>{viewing.title}</h2>
          <p className="small muted" style={{ marginTop: 0 }}>{viewing.description} · {viewing.date}</p>
          {viewing.sections.map((s, i) => (
            <div key={i} style={{ marginTop: ".8rem" }}>
              <b style={{ fontSize: 14.5 }}>{s.title}</b>
              <p className="small" style={{ margin: ".3rem 0 0", lineHeight: 1.65 }}>{s.text}</p>
            </div>
          ))}
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1.2rem" }}>
            <button className="btn btn--ghost" onClick={() => setViewing(null)}>Close</button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

/* ---------------- Library (GEO covers) ---------------- */

export function LibraryTab() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: photos = [], isLoading } = useQuery({ queryKey: ["agentLibrary"], queryFn: apiGetLibrary });
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const setList = (list: typeof photos) => {
    queryClient.cancelQueries({ queryKey: ["agentLibrary"] });
    queryClient.setQueryData(["agentLibrary"], list);
  };
  const deleteMutation = useMutation({ mutationFn: apiDeleteLibraryPhoto, onSuccess: (l) => { setList(l); setDeleteId(null); toast("Photo deleted"); } });
  const uploadMutation = useMutation({ mutationFn: apiSaveLibraryPhoto, onSuccess: (l) => { setList(l); toast("Photo added to library ✓"); } });

  async function onPick(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!/^image\/(jpeg|png|heic|webp|svg\+xml)$/.test(file.type)) {
      toast("JPG, PNG, HEIC or WEBP only.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast("Photos must be 20 MB or smaller.");
      return;
    }
    try {
      const src = await shrinkToSquare(file);
      uploadMutation.mutate({ id: `lp_${Date.now()}`, src, used: false, addedAt: new Date().toISOString().slice(0, 10) });
    } catch {
      toast("The photo couldn't be uploaded. Try again.");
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
        <b className="small">Drop your photos here or click to choose them</b>
        <p className="small muted" style={{ margin: ".3rem 0 0" }}>
          JPG, PNG, HEIC or WEBP, from 10 KB to 20 MB, at least 512x512 px. Photos are cropped to a square.
        </p>
      </div>

      {photos.length > 0 && (
        <p className="small muted" style={{ margin: ".9rem 0 .5rem" }}>
          {unused === 0
            ? "All photos have been used: the agent starts over from the first one."
            : `${unused} of ${photos.length} photos not used yet`}
        </p>
      )}

      {isLoading ? (
        <Spinner label="Loading library…" />
      ) : photos.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "2rem 1.5rem" }}>
          <div style={{ fontSize: 28 }}>🖼️</div>
          <b className="small">No photos yet</b>
          <p className="small muted" style={{ margin: ".3rem 0 0" }}>
            Upload your photos and the agent will use them as article covers, starting from the oldest one.
          </p>
        </div>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
          {photos.map((p) => (
            <div key={p.id} className="card" style={{ padding: ".6rem" }}>
              <div style={{ position: "relative" }}>
                <img src={p.src} alt="" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", borderRadius: 6, display: "block" }} />
                {p.used && <span className="badge badge--green" style={{ position: "absolute", top: 6, left: 6 }}>Used</span>}
              </div>
              <div className="row row--between" style={{ marginTop: ".45rem" }}>
                <span className="small muted">{p.addedAt}</span>
                <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(p.id)}>Delete</button>
              </div>
              {deleteId === p.id && (
                <div style={{ marginTop: ".5rem", borderTop: "1px solid var(--ds-main-border)", paddingTop: ".5rem" }}>
                  <b className="small">Delete this photo?</b>
                  <p className="small muted" style={{ margin: ".25rem 0 .5rem" }}>
                    The photo is removed from the library. Articles already published keep the cover they have.
                  </p>
                  <div className="row" style={{ gap: ".4rem" }}>
                    <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(p.id)}>Delete</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>Cancel</button>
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
