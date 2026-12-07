import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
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
  const { t } = useTranslation();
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
      toast(t("templates.savedToast"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: apiDeleteTemplate,
    onSuccess: (list) => {
      setList(list);
      setDeleteId(null);
      toast(t("templates.deletedToast"));
    },
  });

  const statusText = (s: Template["status"]) =>
    s === "Active" ? t("templates.statusActive") : t("templates.statusPending");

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
          <h1 style={{ fontSize: 26 }}>{t("templates.title")}</h1>
          <p className="muted">{t("templates.desc")}</p>
        </div>
        <button className="btn btn--brand" onClick={() => setEditing(emptyTemplate())}>{t("templates.newTemplateBtn")}</button>
      </div>

      {isLoading ? (
        <Spinner label={t("templates.loading")} />
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="ct__table">
            <thead>
              <tr><th>{t("common.name")}</th><th>{t("templates.colChannel")}</th><th>{t("common.status")}</th><th>{t("templates.colPreview")}</th><th>{t("templates.colUpdated")}</th><th></th></tr>
            </thead>
            <tbody>
              {templates.map((tpl) => (
                <tr key={tpl.id}>
                  <td>
                    <b>{tpl.name}</b>
                    {deleteId === tpl.id && (
                      <div className="row" style={{ marginTop: ".4rem" }}>
                        <span className="small muted">{t("templates.deleteConfirm")}</span>
                        <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(tpl.id)}>{t("common.yes")}</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.no")}</button>
                      </div>
                    )}
                  </td>
                  <td><span className={`badge ${tpl.channel === "SMS" ? "badge--green" : tpl.channel === "Email" ? "badge--blue" : "badge--brand"}`}>{tpl.channel}</span></td>
                  <td><span className={`badge ${tpl.status === "Active" ? "badge--green" : ""}`}>{statusText(tpl.status)}</span></td>
                  <td className="muted small" style={{ maxWidth: 320, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {tpl.subject ? `${tpl.subject} — ` : ""}{tpl.body}
                  </td>
                  <td className="muted small">{tpl.date}</td>
                  <td>
                    <div className="row" style={{ justifyContent: "flex-end", gap: ".35rem" }}>
                      <button className="btn btn--soft btn--sm" onClick={() => { setEditing({ ...tpl }); }}>{t("common.edit")}</button>
                      <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(tpl.id)}>{t("common.delete")}</button>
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
          <h2 style={{ fontSize: 19 }}>{templates.some((tpl) => tpl.id === editing.id) ? t("templates.editTemplate") : t("templates.newTemplate")}</h2>

          <div className="ct__form">
            <div className="row">
              <div className="field" style={{ flex: 1 }}>
                <label>{t("templates.nameLabel")}</label>
                <input className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder={t("templates.namePlaceholder")} />
              </div>
              <div className="field" style={{ width: 140 }}>
                <label>{t("templates.channelLabel")}</label>
                <select className="select" value={editing.channel} onChange={(e) => setEditing({ ...editing, channel: e.target.value as Channel })}>
                  {CHANNELS.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>

            {editing.channel === "Email" && (
              <div className="field">
                <label>{t("templates.subjectLabel")}</label>
                <input className="input" value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} placeholder={t("templates.subjectPlaceholder")} />
              </div>
            )}

            <div className="field">
              <label>{t("templates.bodyLabel")}</label>
              <textarea
                ref={bodyRef}
                className="textarea"
                rows={5}
                value={editing.body}
                onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                placeholder={t("templates.bodyPlaceholder")}
              />
            </div>

            <div className="field">
              <label>{t("templates.insertVariable")}</label>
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
                {t("templates.smsPartsInfo", { len: smsParts.len, count: smsParts.parts })}
              </p>
            )}

            <p className="muted small">
              {t("templates.rules")}
            </p>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={editing.name.trim().length === 0 || editing.body.trim().length === 0 || saveMutation.isPending}
              onClick={() => saveMutation.mutate(editing)}
            >
              {saveMutation.isPending ? t("common.saving") : t("templates.saveTemplate")}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
