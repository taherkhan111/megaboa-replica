import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiDeleteContact,
  apiGetContacts,
  apiImportContactsCsv,
  apiSaveContact,
} from "../lib/engagementApi";
import { seedTags } from "../data/seedEngagement";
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

type Dialog = "none" | "edit" | "import";

export default function ContactsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: contacts = [], isLoading } = useQuery({ queryKey: ["contacts"], queryFn: apiGetContacts });

  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("all");
  const [dialog, setDialog] = useState<Dialog>("none");
  const [draft, setDraft] = useState<Contact | null>(null);
  const [csvText, setCsvText] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);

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
      toast("Contact saved ✓");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: apiDeleteContact,
    onSuccess: (list) => {
      setList(list);
      setDeleteId(null);
      toast("Contact deleted");
    },
  });

  const importMutation = useMutation({
    mutationFn: apiImportContactsCsv,
    onSuccess: ({ list, imported, skipped }) => {
      setList(list);
      setDialog("none");
      setCsvText("");
      toast(`Imported ${imported} contact${imported === 1 ? "" : "s"}${skipped ? ` · ${skipped} skipped` : ""}`);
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

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Contacts</h1>
          <p className="muted">Everyone you can send review requests to — imported manually or from CSV.</p>
        </div>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => setDialog("import")}>⬆ Import CSV</button>
          <button className="btn btn--brand" onClick={() => { setDraft(emptyContact()); setDialog("edit"); }}>+ Add contact</button>
        </div>
      </div>

      {/* tags */}
      <div className="row wrap" style={{ gap: "0.5rem", marginBottom: "0.9rem" }}>
        <button className={`ct__tag ${tagFilter === "all" ? "is-active" : ""}`} onClick={() => setTagFilter("all")}>
          All ({contacts.length})
        </button>
        {seedTags.map((t) => (
          <button
            key={t.name}
            className={`ct__tag ${tagFilter === t.name ? "is-active" : ""}`}
            style={tagFilter === t.name ? { background: t.color, borderColor: t.color, color: "#fff" } : { borderColor: t.color, color: t.color }}
            onClick={() => setTagFilter(t.name)}
          >
            {t.name} ({contacts.filter((c) => c.tags.includes(t.name)).length})
          </button>
        ))}
        <input
          className="input"
          style={{ width: 230, height: "2rem", marginLeft: "auto" }}
          placeholder="Search name, email, phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <Spinner label="Loading contacts…" />
      ) : contacts.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem 1rem" }}>
          <b>No contacts yet</b>
          <p className="muted small">
            Your contact book starts empty. Import a CSV (First Name, Last Name, Phone, Email…) or share your
            Opt-In page to collect contacts, then send review requests from Send.
          </p>
          <div className="row" style={{ justifyContent: "center", marginTop: "0.6rem" }}>
            <button className="btn btn--brand btn--sm" onClick={() => setDialog("import")}>⬆ Import CSV</button>
            <a className="btn btn--ghost btn--sm" href="/reputation/opt-in">Open Opt-In page</a>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem 1rem" }}>
          <b>No contacts match</b>
          <p className="muted small">Try another filter or clear the search.</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="ct__table">
            <thead>
              <tr>
                <th>Name</th><th>Email</th><th>Phone</th><th>Tags</th><th>Service date</th><th>Added</th><th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id}>
                  <td>
                    <b>{c.firstName} {c.lastName}</b>
                    {deleteId === c.id && (
                      <div className="row" style={{ marginTop: ".4rem" }}>
                        <span className="small muted">Delete permanently?</span>
                        <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(c.id)}>Yes</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>No</button>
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
                      <button className="btn btn--soft btn--sm" onClick={() => toast("Quick request — use the Send page")}>✉ Send</button>
                      <button className="btn btn--ghost btn--sm" onClick={() => { setDraft({ ...c }); setDialog("edit"); }}>Edit</button>
                      <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(c.id)}>Delete</button>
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
          <h2 style={{ fontSize: 19 }}>{contacts.some((c) => c.id === draft.id) ? "Edit contact" : "Add contact"}</h2>
          <div className="ct__form">
            <div className="row">
              <div className="field" style={{ flex: 1 }}><label>First name</label>
                <input className="input" value={draft.firstName} onChange={(e) => setDraft({ ...draft, firstName: e.target.value })} /></div>
              <div className="field" style={{ flex: 1 }}><label>Last name</label>
                <input className="input" value={draft.lastName} onChange={(e) => setDraft({ ...draft, lastName: e.target.value })} /></div>
            </div>
            <div className="field"><label>Email</label>
              <input className="input" type="email" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></div>
            <div className="field"><label>Phone (with country prefix)</label>
              <input className="input" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="+1 917 555 0100" /></div>
            <div className="field"><label>Service date — a review request is scheduled after this date</label>
              <input className="input" type="date" value={draft.serviceDate ?? ""} onChange={(e) => setDraft({ ...draft, serviceDate: e.target.value || undefined })} /></div>
            <div className="field"><label>Tags</label>
              <div className="row wrap" style={{ gap: ".4rem" }}>
                {seedTags.map((t) => {
                  const on = draft.tags.includes(t.name);
                  return (
                    <button
                      key={t.name}
                      type="button"
                      className="ct__tag"
                      style={on ? { background: t.color, borderColor: t.color, color: "#fff" } : { borderColor: t.color, color: t.color }}
                      onClick={() => setDraft({ ...draft, tags: on ? draft.tags.filter((x) => x !== t.name) : [...draft.tags, t.name] })}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => { setDialog("none"); setDraft(null); }}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={draft.firstName.trim().length === 0 || saveMutation.isPending}
              onClick={() => saveMutation.mutate(draft)}
            >
              {saveMutation.isPending ? "Saving…" : "Save contact"}
            </button>
          </div>
        </Overlay>
      )}

      {/* import dialog */}
      {dialog === "import" && (
        <Overlay onClose={() => setDialog("none")}>
          <h2 style={{ fontSize: 19 }}>Import contacts from CSV</h2>
          <p className="muted small">
            Columns: <b>First Name, Last Name, Phone, Email, Service Date, Service Time, Tag</b> — paste your CSV below (only the header is required to start).
          </p>
          <textarea
            className="textarea"
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={SAMPLE_CSV}
            style={{ fontFamily: "monospace", fontSize: 12.5 }}
          />
          <div className="row row--between" style={{ marginTop: "0.9rem" }}>
            <button className="btn btn--ghost btn--sm" onClick={() => setCsvText(SAMPLE_CSV)}>Insert header row</button>
            <div className="row">
              <button className="btn btn--ghost" onClick={() => setDialog("none")}>Cancel</button>
              <button
                className="btn btn--brand"
                disabled={csvText.trim().length === 0 || importMutation.isPending}
                onClick={() => importMutation.mutate(csvText)}
              >
                {importMutation.isPending ? "Importing…" : "Import"}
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
