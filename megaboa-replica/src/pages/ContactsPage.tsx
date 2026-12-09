import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  apiDeleteContact,
  apiGetContacts,
  apiImportContactsCsv,
  apiSaveContact,
} from "../lib/engagementApi";
import type { Contact } from "../types";
import { Spinner, useToast } from "../components/ui";

const emptyContact = (): Contact => ({
  id: `c_${Date.now()}`,
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  addedAt: new Date().toISOString().slice(0, 10),
  tags: [],
});

/** Deterministic color per tag name (the vocabulary itself comes from real contacts). */
/** Tag chip colors — every entry meets WCAG AA (>= 4.5:1 vs white) both as
 *  text on a white card and as white text on the filled chip (the ratio is
 *  symmetric), unlike the original brighter palette. */
const TAG_COLORS = ["#4a751d", "#1f66b8", "#996a00", "#1f7550", "#c2410c", "#7e22ce", "#0f766e", "#be123c"];
function tagColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return TAG_COLORS[h % TAG_COLORS.length];
}

type Dialog = "none" | "edit" | "import";

export default function ContactsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: contacts = [], isLoading } = useQuery({ queryKey: ["contacts"], queryFn: apiGetContacts });

  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("all");
  const [dialog, setDialog] = useState<Dialog>("none");
  const [draft, setDraft] = useState<Contact | null>(null);
  const [csvText, setCsvText] = useState("");
  const [newTag, setNewTag] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  /** Tag vocabulary = every tag that appears on a real contact, with counts. */
  const tagVocab = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of contacts) for (const tag of c.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return [...counts.entries()].map(([name, count]) => ({ name, count, color: tagColor(name) }));
  }, [contacts]);

  function commitNewTag() {
    const tag = newTag.trim();
    setNewTag("");
    if (!tag || !draft || draft.tags.includes(tag)) return;
    setDraft({ ...draft, tags: [...draft.tags, tag] });
  }

  const setList = (list: Contact[]) => {
    queryClient.cancelQueries({ queryKey: ["contacts"] });
    queryClient.setQueryData(["contacts"], list);
  };

  const saveMutation = useMutation({
    mutationFn: apiSaveContact,
    onSuccess: (list) => {
      setList(list);
      setDialog("none");
      setDraft(null);
      setNewTag("");
      toast(t("contacts.savedToast"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: apiDeleteContact,
    onSuccess: (list) => {
      setList(list);
      setDeleteId(null);
      toast(t("contacts.deletedToast"));
    },
  });

  const importMutation = useMutation({
    mutationFn: apiImportContactsCsv,
    onSuccess: ({ list, imported, skipped }) => {
      setList(list);
      setDialog("none");
      setCsvText("");
      toast(
        t("contacts.imported", { count: imported }) + (skipped ? t("contacts.skippedSuffix", { count: skipped }) : ""),
      );
    },
    onError: (e) => toast(e.message),
  });

  const visible = useMemo(() => {
    return contacts.filter((c) => {
      if (tagFilter !== "all" && !c.tags.includes(tagFilter)) return false;
      if (!search) return true;
      const hay = `${c.firstName} ${c.lastName} ${c.email} ${c.phone}`.toLowerCase();
      return hay.includes(search.toLowerCase());
    });
  }, [contacts, search, tagFilter]);

  const SAMPLE_CSV = "First Name,Last Name,Phone,Email,Service Date,Service Time,Tag";

  function loadCsvFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result ?? ""));
    reader.readAsText(file);
  }

  function downloadSample() {
    const sample = [
      SAMPLE_CSV,
      "Jane,Doe,+15551234567,jane@example.com,2026-01-01,10:00,VIP",
      "Sam,Rivera,,sam@example.com,,,",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([sample], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "megaboa-contacts-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("contacts.title")}</h1>
          <p className="muted">{t("contacts.desc")}</p>
        </div>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => setDialog("import")}>{t("contacts.importCsv")}</button>
          <button className="btn btn--brand" onClick={() => { setDraft(emptyContact()); setDialog("edit"); }}>{t("contacts.addContactBtn")}</button>
        </div>
      </div>

      {/* tags */}
      <div className="row wrap" style={{ gap: "0.5rem", marginBottom: "0.9rem" }}>
        <button className={`ct__tag ${tagFilter === "all" ? "is-active" : ""}`} onClick={() => setTagFilter("all")}>
          {t("contacts.allTag", { n: contacts.length })}
        </button>
        {tagVocab.map((tg) => (
          <button
            key={tg.name}
            className={`ct__tag ${tagFilter === tg.name ? "is-active" : ""}`}
            style={tagFilter === tg.name ? { background: tg.color, borderColor: tg.color, color: "#fff" } : { borderColor: tg.color, color: tg.color }}
            onClick={() => setTagFilter(tg.name)}
          >
            {tg.name} ({tg.count})
          </button>
        ))}
        <input
          className="input"
          style={{ width: 230, height: "2rem", marginLeft: "auto" }}
          placeholder={t("contacts.searchPlaceholder")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <Spinner label={t("contacts.loading")} />
      ) : contacts.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem 1rem" }}>
          <b>{t("contacts.emptyTitle")}</b>
          <p className="muted small">
            {t("contacts.emptyBody")}
          </p>
          <div className="row" style={{ justifyContent: "center", marginTop: "0.6rem" }}>
            <button className="btn btn--brand btn--sm" onClick={() => setDialog("import")}>{t("contacts.importCsv")}</button>
            <a className="btn btn--ghost btn--sm" href="/reputation/opt-in">{t("contacts.openOptIn")}</a>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem 1rem" }}>
          <b>{t("contacts.noMatchTitle")}</b>
          <p className="muted small">{t("contacts.noMatchBody")}</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="ct__table">
            <thead>
              <tr>
                <th>{t("common.name")}</th><th>{t("common.email")}</th><th>{t("contacts.colPhone")}</th><th>{t("contacts.colTags")}</th><th>{t("contacts.colServiceDate")}</th><th>{t("contacts.colAdded")}</th><th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id}>
                  <td>
                    <b>{c.firstName} {c.lastName}</b>
                    {deleteId === c.id && (
                      <div className="row" style={{ marginTop: ".4rem" }}>
                        <span className="small muted">{t("contacts.deletePermanently")}</span>
                        <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(c.id)}>{t("common.yes")}</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.no")}</button>
                      </div>
                    )}
                  </td>
                  <td>{c.email || <span className="muted">—</span>}</td>
                  <td>{c.phone || <span className="muted">—</span>}</td>
                  <td>
                    <div className="row wrap" style={{ gap: ".3rem" }}>
                      {c.tags.length === 0 && <span className="muted">—</span>}
                      {c.tags.map((t) => <span key={t} className="badge badge--brand">{t}</span>)}
                    </div>
                  </td>
                  <td>{c.serviceDate ?? <span className="muted">—</span>}</td>
                  <td className="muted small">{c.addedAt}</td>
                  <td>
                    <div className="row" style={{ justifyContent: "flex-end", gap: ".35rem" }}>
                      <button className="btn btn--soft btn--sm" onClick={() => toast(t("contacts.sendHintToast"))}>{t("contacts.sendBtn")}</button>
                      <button className="btn btn--ghost btn--sm" onClick={() => { setDraft({ ...c }); setDialog("edit"); }}>{t("common.edit")}</button>
                      <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(c.id)}>{t("common.delete")}</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* edit dialog */}
      {dialog === "edit" && draft && (
        <Overlay onClose={() => { setDialog("none"); setDraft(null); }}>
          <h2 style={{ fontSize: 19 }}>{contacts.some((c) => c.id === draft.id) ? t("contacts.editContact") : t("contacts.addContact")}</h2>
          <div className="ct__form">
            <div className="row">
              <div className="field" style={{ flex: 1 }}><label>{t("contacts.firstName")}</label>
                <input className="input" value={draft.firstName} onChange={(e) => setDraft({ ...draft, firstName: e.target.value })} /></div>
              <div className="field" style={{ flex: 1 }}><label>{t("contacts.lastName")}</label>
                <input className="input" value={draft.lastName} onChange={(e) => setDraft({ ...draft, lastName: e.target.value })} /></div>
            </div>
            <div className="field"><label>{t("common.email")}</label>
              <input className="input" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></div>
            <div className="field"><label>{t("contacts.phone")}</label>
              <input className="input" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="+1 917 555 0100" /></div>
            <div className="field"><label>{t("contacts.serviceDate")}</label>
              <input className="input" type="date" value={draft.serviceDate ?? ""} onChange={(e) => setDraft({ ...draft, serviceDate: e.target.value || undefined })} /></div>
            <div className="field"><label>{t("contacts.tags")}</label>
              <div className="row wrap" style={{ gap: ".4rem" }}>
                {tagVocab.map((tg) => {
                  const on = draft.tags.includes(tg.name);
                  return (
                    <button
                      key={tg.name}
                      type="button"
                      className="ct__tag"
                      style={on ? { background: tg.color, borderColor: tg.color, color: "#fff" } : { borderColor: tg.color, color: tg.color }}
                      onClick={() => setDraft({ ...draft, tags: on ? draft.tags.filter((x) => x !== tg.name) : [...draft.tags, tg.name] })}
                    >
                      {tg.name}
                    </button>
                  );
                })}
                {draft.tags.filter((x) => !tagVocab.some((tg) => tg.name === x)).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className="ct__tag is-active"
                    onClick={() => setDraft({ ...draft, tags: draft.tags.filter((x) => x !== tag) })}
                  >
                    {tag} ×
                  </button>
                ))}
              </div>
              <div className="row" style={{ gap: ".4rem", marginTop: ".5rem" }}>
                <input
                  className="input"
                  style={{ height: "2rem", flex: 1 }}
                  placeholder={t("contacts.tagPlaceholder")}
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitNewTag();
                    }
                  }}
                />
                <button type="button" className="btn btn--soft btn--sm" onClick={commitNewTag} disabled={!newTag.trim()}>
                  {t("common.add")}
                </button>
              </div>
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => { setDialog("none"); setDraft(null); setNewTag(""); }}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={draft.firstName.trim().length === 0 || saveMutation.isPending}
              onClick={() => saveMutation.mutate(draft)}
            >
              {saveMutation.isPending ? t("common.saving") : t("contacts.saveContact")}
            </button>
          </div>
        </Overlay>
      )}

      {/* import dialog */}
      {dialog === "import" && (
        <Overlay onClose={() => setDialog("none")}>
          <h2 style={{ fontSize: 19 }}>{t("contacts.importTitle")}</h2>
          <p className="muted small">
            {t("contacts.columnsLabel")} <b>First Name, Last Name, Phone, Email, Service Date, Service Time, Tag</b> {t("contacts.columnsHint")}
          </p>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) loadCsvFile(f);
            }}
            style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}
          >
            <textarea
              className="textarea"
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={SAMPLE_CSV}
              style={{ fontFamily: "monospace", fontSize: 12.5 }}
            />
            <span className="muted small">{t("contacts.dropHint")}</span>
          </div>
          <div className="row row--between" style={{ marginTop: "0.9rem", gap: "0.5rem", flexWrap: "wrap" }}>
            <div className="row" style={{ gap: "0.4rem" }}>
              <label className="btn btn--ghost btn--sm" style={{ cursor: "pointer" }}>
                {t("contacts.chooseFile")}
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
              <button className="btn btn--ghost btn--sm" onClick={() => setCsvText(SAMPLE_CSV)}>{t("contacts.insertHeader")}</button>
              <button className="btn btn--ghost btn--sm" onClick={downloadSample}>{t("contacts.downloadSample")}</button>
            </div>
            <div className="row">
              <button className="btn btn--ghost" onClick={() => setDialog("none")}>{t("common.cancel")}</button>
              <button
                className="btn btn--brand"
                disabled={csvText.trim().length === 0 || importMutation.isPending}
                onClick={() => importMutation.mutate(csvText)}
              >
                {importMutation.isPending ? t("contacts.importing") : t("common.import")}
              </button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
}

export function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="ovl" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ovl__box card">{children}</div>
      <style>{`
        .ovl { position: fixed; inset: 0; background: rgba(29,29,31,.45); display: flex; align-items: center; justify-content: center; z-index: 50; padding: 1rem; }
        .ovl__box { width: min(520px, 96vw); max-height: 90vh; overflow-y: auto; padding: 1.4rem 1.5rem; }
      `}</style>
    </div>
  );
}
