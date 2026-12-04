import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDeleteTemplate, apiGetTemplates, apiSaveTemplate } from "../lib/engagementApi";
import type { Channel, Template } from "../types";
import { Spinner, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";

const CHANNELS: Channel[] = ["SMS", "Email", "WhatsApp", "Telegram"];
const VARIABLES = ["{Name}", "{Review Link}", "{Opt-Out Link}", "{Location Name}"];

const emptyTemplate = (): Template => ({
  id: `t_${Date.now()}`,
  name: "",
  channel: "SMS",
  status: "Active",
  subject: "",
  body: "",
  date: new Date().toISOString().slice(0, 10),
});

export default function TemplatesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: templates = [], isLoading } = useQuery({ queryKey: ["templates"], queryFn: apiGetTemplates });

  const [editing, setEditing] = useState<Template | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const setList = (list: Template[]) => {
    queryClient.cancelQueries({ queryKey: ["templates"] });
    queryClient.setQueryData(["templates"], list);
  };

  const saveMutation = useMutation({
    mutationFn: apiSaveTemplate,
    onSuccess: (list) => {
      setList(list);
      setEditing(null);
      toast("Template saved ✓");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: apiDeleteTemplate,
    onSuccess: (list) => {
      setList(list);
      setDeleteId(null);
      toast("Template deleted");
    },
  });

  const smsParts = useMemo(() => {
    if (!editing || editing.channel !== "SMS") return null;
    const len = editing.body.length;
    return { len, parts: Math.max(1, Math.ceil(len / 160)), limit: 160 };
  }, [editing]);

  function insertVariable(v: string) {
    if (!editing) return;
    const ta = bodyRef.current;
    const pos = ta ? ta.selectionStart : editing.body.length;
    const body = editing.body.slice(0, pos) + v + editing.body.slice(pos);
    setEditing({ ...editing, body });
    requestAnimationFrame(() => {
      if (ta) {
        ta.focus();
        ta.selectionStart = ta.selectionEnd = pos + v.length;
      }
    });
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Templates</h1>
          <p className="muted">Reusable messages for review requests — SMS, Email, WhatsApp and Telegram.</p>
        </div>
        <button className="btn btn--brand" onClick={() => setEditing(emptyTemplate())}>+ New template</button>
      </div>

      {isLoading ? (
        <Spinner label="Loading templates…" />
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="ct__table">
            <thead>
              <tr><th>Name</th><th>Channel</th><th>Status</th><th>Preview</th><th>Updated</th><th></th></tr>
            </thead>
            <tbody>
              {templates.map((t) => (
                <tr key={t.id}>
                  <td>
                    <b>{t.name}</b>
                    {deleteId === t.id && (
                      <div className="row" style={{ marginTop: ".4rem" }}>
                        <span className="small muted">Delete?</span>
                        <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(t.id)}>Yes</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>No</button>
                      </div>
                    )}
                  </td>
                  <td><span className={`badge ${t.channel === "SMS" ? "badge--green" : t.channel === "Email" ? "badge--blue" : "badge--brand"}`}>{t.channel}</span></td>
                  <td><span className={`badge ${t.status === "Active" ? "badge--green" : ""}`}>{t.status}</span></td>
                  <td className="muted small" style={{ maxWidth: 320, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {t.subject ? `${t.subject} — ` : ""}{t.body}
                  </td>
                  <td className="muted small">{t.date}</td>
                  <td>
                    <div className="row" style={{ justifyContent: "flex-end", gap: ".35rem" }}>
                      <button className="btn btn--soft btn--sm" onClick={() => { setEditing({ ...t }); }}>Edit</button>
                      <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(t.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Overlay onClose={() => setEditing(null)}>
          <h2 style={{ fontSize: 19 }}>{templates.some((t) => t.id === editing.id) ? "Edit template" : "New template"}</h2>

          <div className="ct__form">
            <div className="row">
              <div className="field" style={{ flex: 1 }}>
                <label>Template name</label>
                <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Post-Visit SMS" />
              </div>
              <div className="field" style={{ width: 140 }}>
                <label>Channel</label>
                <select className="select" value={editing.channel} onChange={(e) => setEditing({ ...editing, channel: e.target.value as Channel })}>
                  {CHANNELS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>

            {editing.channel === "Email" && (
              <div className="field">
                <label>Subject</label>
                <input className="input" value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} placeholder="How was your visit at {Location Name}?" />
              </div>
            )}

            <div className="field">
              <label>Body</label>
              <textarea
                ref={bodyRef}
                className="textarea"
                rows={5}
                value={editing.body}
                onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                placeholder="Hi {Name}! Thanks for visiting…"
              />
            </div>

            <div className="field">
              <label>Insert variable</label>
              <div className="row wrap" style={{ gap: ".4rem" }}>
                {VARIABLES.map((v) => (
                  <button key={v} type="button" className="badge badge--brand" style={{ cursor: "pointer", border: "none", fontSize: 12 }} onClick={() => insertVariable(v)}>
                    + {v}
                  </button>
                ))}
              </div>
            </div>

            {smsParts && (
              <p className={`small ${smsParts.len > smsParts.limit * 3 ? "" : "muted"}`} style={smsParts.len > smsParts.limit * 3 ? { color: "var(--ds-danger)" } : undefined}>
                {smsParts.len} characters — {smsParts.parts} SMS part{smsParts.parts > 1 ? "s" : ""} (160 chars = 1 part)
              </p>
            )}

            <p className="muted small">
              Rules: no raw URLs (use {"{Review Link}"}), messages go through approval, WhatsApp templates must end with text — not a variable.
            </p>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={editing.name.trim().length === 0 || editing.body.trim().length === 0 || saveMutation.isPending}
              onClick={() => saveMutation.mutate(editing)}
            >
              {saveMutation.isPending ? "Saving…" : "Save template"}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
