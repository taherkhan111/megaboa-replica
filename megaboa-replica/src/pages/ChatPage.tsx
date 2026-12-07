import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import {
  apiDeleteConversation,
  apiGetConversations,
  apiSaveConversation,
  planChatReply,
} from "../lib/agentApi";
import type { ChatMessage, Conversation } from "../types";
import { Spinner, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";
import { useTranslation } from "react-i18next";

const MAX_IMAGES = 3;

const STATE_LABEL: Record<string, string> = {
  queued: "chat.stateQueued",
  is_thinking: "chat.stateThinking",
  generating: "chat.stateGenerating",
  waiting_for_tool_approval: "chat.stateWaitingApproval",
  running_tool: "chat.stateRunningTool",
  completed: "chat.stateCompleted",
  failed: "chat.stateFailed",
  cancelled: "chat.stateCancelled",
  interrupted: "chat.stateInterrupted",
};

const SUGGESTIONS = ["chat.suggestion1", "chat.suggestion2", "chat.suggestion3", "chat.suggestion4"] as const;

const uid = () => `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export default function ChatPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ["chatConversations"],
    queryFn: apiGetConversations,
  });

  const active = conversations.find((c) => c.id === id) ?? null;
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => { timers.current.forEach((t) => window.clearTimeout(t)); }, []);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [active?.messages.length, active?.messages.at(-1)?.runState]);

  const setList = (list: Conversation[]) => {
    queryClient.cancelQueries({ queryKey: ["chatConversations"] });
    queryClient.setQueryData(["chatConversations"], list);
  };

  const saveMutation = useMutation({ mutationFn: apiSaveConversation, onSuccess: setList });
  const deleteMutation = useMutation({
    mutationFn: apiDeleteConversation,
    onSuccess: (list) => {
      setList(list);
      setDeleteId(null);
      if (id) navigate("/chat", { replace: true });
      toast(t("chat.convDeleted"));
    },
  });

  /**
   * Read the freshest conversation from the cache, apply `mut`, write it
   * back and persist — so async run-state patches never clobber each other.
   */
  const patchConv = (convId: string, mut: (c: Conversation) => Conversation) => {
    const list = queryClient.getQueryData<Conversation[]>(["chatConversations"]) ?? [];
    const idx = list.findIndex((c) => c.id === convId);
    if (idx < 0) return;
    const next = { ...list[idx], ...mut(list[idx]), updatedAt: new Date().toISOString() };
    const newList = [...list];
    newList[idx] = next;
    setList(newList);
    saveMutation.mutate(next);
  };

  const patchMessage = (convId: string, messageId: string, mut: (m: ChatMessage) => ChatMessage) =>
    patchConv(convId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === messageId ? mut(m) : m)) }));

  async function send() {
    const text = draft.trim();
    if (!text && attachments.length === 0) return;
    if (attachments.length > MAX_IMAGES) {
      toast(t("chat.maxImages", { n: MAX_IMAGES }));
      return;
    }

    const now = new Date().toISOString();
    const userMsg: ChatMessage = { id: uid(), role: "user", text, createdAt: now, images: attachments };
    const assistantId = uid();
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      text: "",
      createdAt: now,
      runState: "queued",
    };

    // create the conversation if this is a new chat
    let convId = id;
    if (!convId) {
      convId = `cv_${Date.now()}`;
      const fresh: Conversation = {
        id: convId,
        title: text.slice(0, 48) || t("chat.newChat"),
        messages: [userMsg, assistantMsg],
        updatedAt: now,
      };
      setList([fresh, ...(queryClient.getQueryData<Conversation[]>(["chatConversations"]) ?? [])]);
      saveMutation.mutate(fresh);
      navigate(`/chat/conversation/${convId}`, { replace: true });
    } else {
      patchConv(convId, (c) => ({ ...c, messages: [...c.messages, userMsg, assistantMsg] }));
    }
    setDraft("");
    setAttachments([]);

    // run-state machine: queued → is_thinking → (tool?) → generating → completed
    const patch = (mut: (m: ChatMessage) => ChatMessage) => patchMessage(convId!, assistantId, mut);

    const t1 = window.setTimeout(() => patch((m) => ({ ...m, runState: "is_thinking" })), 500);
    const t2 = window.setTimeout(async () => {
      try {
        const plan = await planChatReply(text);
        if (plan.tool) {
          patch((m) => ({
            ...m,
            runState: "waiting_for_tool_approval",
            text: plan.text,
            tool: { name: plan.tool!.name, args: plan.tool!.args, status: "waiting_approval" },
          }));
        } else {
          patch((m) => ({ ...m, runState: "generating", text: plan.text }));
          const t3 = window.setTimeout(() => patch((m) => ({ ...m, runState: "completed" })), 700);
          timers.current.push(t3);
        }
      } catch {
        patch((m) => ({ ...m, runState: "failed", text: t("chat.sendFailed") }));
      }
    }, 1100);
    timers.current.push(t1, t2);
  }

  function approveTool(msg: ChatMessage) {
    if (!id || !msg.tool) return;
    patchMessage(id, msg.id, (m) => ({
      ...m,
      runState: "running_tool",
      tool: { ...m.tool!, status: "running" },
    }));
    const toolName = msg.tool.name;
    const toolTimer = window.setTimeout(async () => {
      try {
        const plan = await planChatReply(msg.text || "");
        // matching proposal → run its side effect (share post, etc.)
        if (plan.tool && plan.tool.name === toolName && plan.tool.apply) await plan.tool.apply();
        if (toolName === "bulk_reply_reviews") {
          const { apiGetReviews } = await import("../lib/coreApi");
          const { apiBulkReplyTargets, apiStartBulkReply } = await import("../lib/agentApi");
          const targets = await apiBulkReplyTargets(await apiGetReviews());
          await apiStartBulkReply(targets);
          queryClient.invalidateQueries({ queryKey: ["bulkReply"] });
        }
        const resultText = plan.tool?.resultText ?? t("chat.toolDone");
        patchMessage(id, msg.id, (m) => ({
          ...m,
          runState: "completed",
          text: resultText,
          tool: { ...m.tool!, status: "done", result: "OK" },
        }));
      } catch {
        patchMessage(id, msg.id, (m) => ({
          ...m,
          runState: "failed",
          tool: { ...m.tool!, status: "done", result: "Error" },
        }));
      }
    }, 1400);
    timers.current.push(toolTimer);
  }

  function denyTool(msg: ChatMessage) {
    if (!id) return;
    patchMessage(id, msg.id, (m) => ({
      ...m,
      runState: "cancelled",
      text: t(STATE_LABEL.cancelled),
      tool: { ...m.tool!, status: "denied" },
    }));
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const picked: string[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) {
        toast(t("chat.imagesOnly"));
        continue;
      }
      if (attachments.length + picked.length >= MAX_IMAGES) {
        toast(t("chat.maxImages", { n: MAX_IMAGES }));
        break;
      }
      try {
        picked.push(await readImage(file));
      } catch {
        toast(t("chat.imageUploadFailed"));
      }
    }
    setAttachments((a) => [...a, ...picked]);
    if (fileRef.current) fileRef.current.value = "";
  }

  const recents = useMemo(
    () => [...conversations].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [conversations],
  );

  if (isLoading) return <Spinner label={t("chat.loadingChat")} />;

  return (
    <div className="chat">
      <aside className="chat__side">
        <button className="btn btn--brand btn--block" onClick={() => navigate("/chat")}>
          {t("chat.newChatBtn")}
        </button>
        <div className="chat__recent">{t("chat.recent")}</div>
        <div className="chat__list">
          {recents.length === 0 && <p className="small muted" style={{ padding: ".5rem .2rem" }}>{t("chat.noConversations")}</p>}
          {recents.map((c) => (
            <div key={c.id} className={`chat__item ${c.id === id ? "is-active" : ""}`}>
              <button className="chat__itemMain" onClick={() => navigate(`/chat/conversation/${c.id}`)}>
                <span className="chat__itemTitle">{c.title}</span>
                <span className="small muted">{new Date(c.updatedAt).toLocaleDateString()}</span>
              </button>
              <span className="chat__itemActions">
                <button title={t("chat.renameAction")} onClick={() => setRenaming({ id: c.id, title: c.title })}>✎</button>
                <button title={t("common.delete")} onClick={() => setDeleteId(c.id)}>🗑</button>
              </span>
            </div>
          ))}
        </div>
      </aside>

      <main className="chat__main">
        {active && (
          <header className="chat__head">
            <b>{active.title}</b>
            <span className="row" style={{ gap: ".4rem" }}>
              <button className="btn btn--ghost btn--sm" onClick={() => setRenaming({ id: active.id, title: active.title })}>
                {t("chat.renameAction")}
              </button>
              <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(active.id)}>{t("common.delete")}</button>
            </span>
          </header>
        )}

        <div className="chat__thread">
          {!active && (
            <div className="chat__home">
              <div style={{ fontSize: 34 }}>✨</div>
              <h1 style={{ fontSize: 24, margin: ".6rem 0 .3rem" }}>{t("chat.homeTitle")}</h1>
              <p className="muted small">{t("chat.homeSubtitle")}</p>
              <div className="row wrap" style={{ gap: ".5rem", justifyContent: "center", marginTop: "1rem" }}>
                {SUGGESTIONS.map((key) => (
                  <button key={key} className="btn btn--soft btn--sm" onClick={() => { setDraft(t(key)); }}>{t(key)}</button>
                ))}
              </div>
            </div>
          )}
          {active && active.messages.length === 0 && (
            <div className="chat__home">
              <h1 style={{ fontSize: 22 }}>{t("chat.homeTitle")}</h1>
            </div>
          )}
          {active && active.messages.map((m) => (
                <div key={m.id} className={`chat__msg chat__msg--${m.role}`}>
                  {m.role === "user" ? (
                    <div className="chat__bubble chat__bubble--user">
                      {m.images && m.images.length > 0 && (
                        <div className="row" style={{ gap: ".35rem", marginBottom: m.text ? ".4rem" : 0 }}>
                          {m.images.map((src, i) => (
                            <img key={i} src={src} alt="" style={{ width: 74, height: 74, objectFit: "cover", borderRadius: 8 }} />
                          ))}
                        </div>
                      )}
                      {m.text}
                    </div>
                  ) : (
                    <div className="chat__bubble chat__bubble--ai">
                      {m.tool && <ToolCard msg={m} onApprove={() => approveTool(m)} onDeny={() => denyTool(m)} />}
                      {m.text && <div style={{ whiteSpace: "pre-wrap" }}>{m.text}</div>}
                      {m.runState && m.runState !== "completed" && (
                        <div className={`chat__state chat__state--${m.runState}`}>
                          {m.runState === "is_thinking" || m.runState === "generating" || m.runState === "queued" || m.runState === "running_tool" ? (
                            <span className="chat__dots" />
                          ) : null}
                          {t(STATE_LABEL[m.runState])}
                        </div>
                      )}
                      {m.runState === "completed" && m.tool && (
                        <div className="chat__state chat__state--completed">✓ {t(STATE_LABEL.completed)}</div>
                      )}
                    </div>
                  )}
                </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <footer className="chat__input">
              {attachments.length > 0 && (
                <div className="row" style={{ gap: ".4rem", marginBottom: ".45rem" }}>
                  {attachments.map((src, i) => (
                    <span key={i} style={{ position: "relative", display: "inline-block" }}>
                      <img src={src} alt="" style={{ width: 52, height: 52, objectFit: "cover", borderRadius: 8, display: "block" }} />
                      <button
                        title={t("chat.removeImageTitle")}
                        onClick={() => setAttachments((a) => a.filter((_, j) => j !== i))}
                        style={{ position: "absolute", top: -6, right: -6, width: 20, height: 20, borderRadius: "50%", border: "none", background: "#1d1d1f", color: "#fff", cursor: "pointer", fontSize: 11, lineHeight: 1 }}
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="chat__inputRow">
                <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: "none" }}
                  onChange={(e) => onFiles(e.target.files)} />
                <button className="btn btn--ghost" title={t("chat.addImageTitle")} onClick={() => fileRef.current?.click()}>🖼</button>
                <textarea
                  className="textarea chat__textarea"
                  rows={1}
                  value={draft}
                  placeholder={t("chat.composerPlaceholder")}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <button className="btn btn--brand" disabled={!draft.trim() && attachments.length === 0} onClick={send}>
                  {t("common.send")}
                </button>
              </div>
            </footer>
      </main>

      {renaming && (
        <Overlay onClose={() => setRenaming(null)}>
          <h2 style={{ fontSize: 19 }}>{t("chat.renameConvTitle")}</h2>
          <p className="small muted" style={{ marginTop: "-.4rem" }}>
            {t("chat.renameConvDesc")}
          </p>
          <div className="ct__form">
            <div className="field">
              <label>{t("chat.titleLabel")}</label>
              <input className="input" value={renaming.title} placeholder={t("chat.convTitlePlaceholder")}
                onChange={(e) => setRenaming({ ...renaming, title: e.target.value })} />
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".5rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setRenaming(null)}>{t("common.cancel")}</button>
            <button className="btn btn--brand" disabled={!renaming.title.trim()}
              onClick={() => {
                patchConv(renaming.id, (c) => ({ ...c, title: renaming.title.trim() }));
                setRenaming(null);
                toast(t("chat.convRenamed"));
              }}>
              {t("common.save")}
            </button>
          </div>
        </Overlay>
      )}

      {deleteId && (() => {
        const conv = conversations.find((c) => c.id === deleteId);
        return (
          <Overlay onClose={() => setDeleteId(null)}>
            <h2 style={{ fontSize: 19 }}>{t("chat.deleteConvTitle")}</h2>
            <p className="small muted" style={{ marginTop: "-.4rem" }}>
              {t("chat.deleteConvDesc", { title: conv?.title ?? "" })}
            </p>
            <div className="row" style={{ justifyContent: "flex-end", gap: ".5rem", marginTop: "1rem" }}>
              <button className="btn btn--ghost" onClick={() => setDeleteId(null)}>{t("common.cancel")}</button>
              <button className="btn btn--danger" onClick={() => deleteMutation.mutate(deleteId)} disabled={deleteMutation.isPending}>
                {deleteMutation.isPending ? t("chat.deleting") : t("common.delete")}
              </button>
            </div>
          </Overlay>
        );
      })()}

      <style>{`
        .chat { display: flex; gap: 1rem; height: calc(100vh - 58px - 3.2rem); min-height: 480px; }
        .chat__side { width: 250px; flex-shrink: 0; display: flex; flex-direction: column; gap: .7rem; }
        .chat__recent { font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--ds-primary-20); padding: 0 .2rem; }
        .chat__list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: .25rem; }
        .chat__item { display: flex; align-items: center; border-radius: var(--ds-corners); }
        .chat__item:hover { background: var(--ds-primary-5); }
        .chat__item.is-active { background: var(--brand-tint); }
        .chat__itemMain { flex: 1; min-width: 0; background: none; border: none; text-align: left; padding: .5rem .55rem; cursor: pointer; display: flex; flex-direction: column; gap: .1rem; }
        .chat__itemTitle { font-size: 13px; font-weight: 600; color: var(--ds-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .chat__item.is-active .chat__itemTitle { color: var(--brand-dark); }
        .chat__itemActions { display: none; gap: .1rem; padding-right: .35rem; }
        .chat__item:hover .chat__itemActions { display: flex; }
        .chat__itemActions button { background: none; border: none; cursor: pointer; font-size: 13px; padding: .2rem; border-radius: 5px; }
        .chat__itemActions button:hover { background: #fff; }
        .chat__main { flex: 1; min-width: 0; display: flex; flex-direction: column; background: #fff; border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); overflow: hidden; }
        .chat__home { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 2rem; }
        .chat__head { display: flex; align-items: center; justify-content: space-between; padding: .7rem 1rem; border-bottom: 1px solid var(--ds-main-border); font-size: 14px; }
        .chat__thread { flex: 1; overflow-y: auto; padding: 1.1rem 1.2rem; display: flex; flex-direction: column; gap: .9rem; }
        .chat__msg { display: flex; }
        .chat__msg--user { justify-content: flex-end; }
        .chat__msg--ai { justify-content: flex-start; }
        .chat__bubble { max-width: 78%; padding: .65rem .9rem; border-radius: 14px; font-size: 14px; line-height: 1.55; }
        .chat__bubble--user { background: var(--brand); color: #fff; border-bottom-right-radius: 4px; }
        .chat__bubble--ai { background: var(--ds-primary-5); color: var(--ds-primary); border-bottom-left-radius: 4px; }
        .chat__state { display: flex; align-items: center; gap: .45rem; margin-top: .5rem; font-size: 12px; color: var(--ds-primary-50); }
        .chat__state--completed { color: var(--ds-main-green-dark); }
        .chat__dots { width: 26px; height: 5px; position: relative; display: inline-block; }
        .chat__dots::before { content: ""; position: absolute; inset: 0; background: radial-gradient(circle, var(--brand) 1.5px, transparent 2px) 0 0/8px 5px repeat-x; animation: chatdots 1s linear infinite; }
        @keyframes chatdots { to { background-position-x: 8px; } }
        .chat__input { border-top: 1px solid var(--ds-main-border); padding: .7rem .9rem .9rem; background: #fff; }
        .chat__inputRow { display: flex; align-items: flex-end; gap: .5rem; }
        .chat__textarea { flex: 1; resize: none; max-height: 130px; }
        .chat__tool { background: #fff; border: 1px solid var(--ds-main-border); border-radius: 10px; padding: .6rem .75rem; margin-bottom: .55rem; }
        .chat__toolName { font-family: ui-monospace, monospace; font-size: 12.5px; font-weight: 700; color: var(--brand-dark); }
        .chat__toolArgs { font-family: ui-monospace, monospace; font-size: 11.5px; color: var(--ds-primary-50); margin: .3rem 0 .5rem; white-space: pre-wrap; }
        @media (max-width: 900px) { .chat__side { display: none; } }
      `}</style>
    </div>
  );
}

function ToolCard({ msg, onApprove, onDeny }: { msg: ChatMessage; onApprove: () => void; onDeny: () => void }) {
  const { t } = useTranslation();
  const tool = msg.tool!;
  const waiting = tool.status === "waiting_approval";
  const running = tool.status === "running";
  return (
    <div className="chat__tool">
      <div className="row row--between">
        <span className="chat__toolName">⚙ {tool.name}</span>
        <span className={`badge ${waiting ? "badge--blue" : running ? "" : tool.status === "denied" ? "badge--red" : "badge--green"}`}>
          {waiting ? t("chat.toolNeedsApproval") : running ? t("chat.toolRunning") : tool.status === "denied" ? t("chat.toolDenied") : t("common.done")}
        </span>
      </div>
      <div className="chat__toolArgs">{JSON.stringify(tool.args, null, 2)}</div>
      {waiting && (
        <div className="row" style={{ gap: ".45rem" }}>
          <button className="btn btn--brand btn--sm" onClick={onApprove}>{t("chat.approve")}</button>
          <button className="btn btn--ghost btn--sm" onClick={onDeny}>{t("chat.deny")}</button>
        </div>
      )}
      {running && <span className="small muted">{t("chat.workingOnRequest")}</span>}
    </div>
  );
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}
