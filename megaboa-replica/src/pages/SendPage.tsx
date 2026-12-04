import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiCreateCampaign,
  apiDeleteCampaign,
  apiGetCampaigns,
  apiGetContacts,
  apiGetQuickRequests,
  apiGetTemplates,
  apiSendQuickRequest,
} from "../lib/engagementApi";
import type { Campaign, Channel, Contact, Template } from "../types";
import { Spinner, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";
import { apiGetReviewLink } from "../lib/engagementApi";
import { businessName, businessSlug } from "../lib/scope";

type Tab = "quick" | "campaigns";

export default function SendPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("quick");

  const quick = useQuery({ queryKey: ["quickRequests"], queryFn: apiGetQuickRequests });
  const campaigns = useQuery({ queryKey: ["campaigns"], queryFn: apiGetCampaigns });
  const contacts = useQuery({ queryKey: ["contacts"], queryFn: apiGetContacts });
  const templates = useQuery({ queryKey: ["templates"], queryFn: apiGetTemplates });

  const [quickOpen, setQuickOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: apiDeleteCampaign,
    onSuccess: (list) => {
      queryClient.setQueryData(["campaigns"], list);
      setDeleteId(null);
      toast("Campaign deleted");
    },
  });

  const noTemplates = (templates.data ?? []).length === 0;
  const noContacts = (contacts.data ?? []).length === 0;

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Send</h1>
          <p className="muted">Invite customers to review you — one-off quick requests or scheduled mass campaigns.</p>
        </div>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => (noTemplates ? toast("Create a template first → Templates") : setCampaignOpen(true))}>
            + Mass campaign
          </button>
          <button className="btn btn--brand" onClick={() => (noContacts ? toast("Add contacts first → Contacts") : setQuickOpen(true))}>
            + Quick request
          </button>
        </div>
      </div>

      <div className="tabs">
        <button className={`tabs__tab ${tab === "quick" ? "is-active" : ""}`} onClick={() => setTab("quick")}>
          Quick Requests <span className="badge" style={{ marginLeft: 4 }}>{quick.data?.length ?? 0}</span>
        </button>
        <button className={`tabs__tab ${tab === "campaigns" ? "is-active" : ""}`} onClick={() => setTab("campaigns")}>
          Campaigns <span className="badge" style={{ marginLeft: 4 }}>{campaigns.data?.length ?? 0}</span>
        </button>
      </div>

      {tab === "quick" && (
        <div style={{ marginTop: "1rem" }}>
          {quick.isLoading ? <Spinner /> : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <table className="ct__table">
                <thead>
                  <tr><th>Recipients</th><th>Template</th><th>Channel</th><th>Status</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {(quick.data ?? []).map((q) => (
                    <tr key={q.id}>
                      <td><b>{q.recipientNames.join(", ")}</b></td>
                      <td>{q.templateName}</td>
                      <td><span className={`badge ${q.channel === "SMS" ? "badge--green" : q.channel === "Email" ? "badge--blue" : "badge--brand"}`}>{q.channel}</span></td>
                      <td><span className={`badge ${q.status === "Delivered" ? "badge--green" : q.status === "Scheduled" ? "badge--blue" : ""}`}>{q.status}</span></td>
                      <td className="muted small">{q.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small" style={{ marginTop: ".7rem" }}>
            Quiet hours respected: requests sent 9PM–11AM are delivered at 11AM recipient time.
          </p>
        </div>
      )}

      {tab === "campaigns" && (
        <div style={{ marginTop: "1rem" }}>
          {campaigns.isLoading ? <Spinner /> : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <table className="ct__table">
                <thead>
                  <tr><th>Campaign</th><th>Channel</th><th>Status</th><th>Contacts</th><th>Delivered</th><th>Date</th><th></th></tr>
                </thead>
                <tbody>
                  {(campaigns.data ?? []).map((c) => (
                    <tr key={c.id}>
                      <td>
                        <b>{c.name}</b>
                        {c.drip && <span className="badge badge--brand" style={{ marginLeft: 6 }}>drip · every {c.drip.every} {c.drip.unit}</span>}
                        {deleteId === c.id && (
                          <div className="row" style={{ marginTop: ".4rem" }}>
                            <span className="small muted">Delete?</span>
                            <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(c.id)}>Yes</button>
                            <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>No</button>
                          </div>
                        )}
                      </td>
                      <td><span className={`badge ${c.channel === "SMS" ? "badge--green" : "badge--blue"}`}>{c.channel}</span></td>
                      <td><span className={`badge ${c.status === "Completed" ? "badge--green" : c.status === "Scheduled" ? "badge--blue" : ""}`}>{c.status}</span></td>
                      <td>{c.contactCount}</td>
                      <td>{c.delivered} / {c.contactCount}</td>
                      <td className="muted small">{c.date}</td>
                      <td>
                        <div className="row" style={{ justifyContent: "flex-end" }}>
                          <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(c.id)}>Delete</button>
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

      {quickOpen && (
        <QuickRequestDialog
          contacts={contacts.data ?? []}
          templates={templates.data ?? []}
          onClose={() => setQuickOpen(false)}
          onSent={() => {
            setQuickOpen(false);
            queryClient.invalidateQueries({ queryKey: ["quickRequests"] });
            toast("Quick request sent ✓");
          }}
        />
      )}

      {campaignOpen && (
        <NewCampaignDialog
          contacts={contacts.data ?? []}
          templates={templates.data ?? []}
          onClose={() => setCampaignOpen(false)}
          onCreated={() => {
            setCampaignOpen(false);
            queryClient.invalidateQueries({ queryKey: ["campaigns"] });
            toast("Campaign scheduled ✓");
          }}
        />
      )}

      <style>{`
        .stepbar { display: flex; gap: .3rem; margin: .9rem 0 1rem; }
        .stepbar__i { flex: 1; text-align: center; font-size: 10.5px; font-weight: 700; color: var(--ds-primary-20); border-top: 3px solid var(--ds-primary-5); padding-top: .4rem; text-transform: uppercase; letter-spacing: .05em; }
        .stepbar__i.is-active { color: var(--brand-dark); border-top-color: var(--brand); }
        .stepbar__i.is-done { color: var(--ds-main-green-dark); border-top-color: var(--ds-main-green); }
        .radio { display: flex; align-items: center; gap: .6rem; border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: .6rem .8rem; cursor: pointer; font-size: 14px; }
        .radio.is-on { border-color: var(--brand); background: var(--brand-tint); }
        .radio input { accent-color: var(--brand); }
        .picklist { max-height: 240px; overflow-y: auto; border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: .4rem; }
        .picklist label { display: flex; align-items: center; gap: .6rem; padding: .4rem .5rem; border-radius: 6px; font-size: 13.5px; cursor: pointer; }
        .picklist label:hover { background: var(--ds-primary-5); }
        .picklist input { accent-color: var(--brand); }
        .previewbox { background: var(--ds-primary-5); border-radius: var(--ds-corners); padding: .9rem 1rem; font-size: 13.5px; display: flex; flex-direction: column; gap: .35rem; }
      `}</style>
    </div>
  );
}

/* ---------------- quick request dialog ---------------- */

function QuickRequestDialog({ contacts, templates, onClose, onSent }: {
  contacts: Contact[];
  templates: Template[];
  onClose: () => void;
  onSent: () => void;
}) {
  const toast = useToast();
  const [selected, setSelected] = useState<string[]>([]);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [search, setSearch] = useState("");
  const { data: link } = useQuery({ queryKey: ["review-link"], queryFn: apiGetReviewLink });

  const mutation = useMutation({
    mutationFn: apiSendQuickRequest,
    onSuccess: onSent,
    onError: (e) => toast(e.message),
  });

  const template = templates.find((t) => t.id === templateId);
  const visible = contacts.filter((c) =>
    `${c.firstName} ${c.lastName} ${c.phone}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Overlay onClose={onClose}>
      <h2 style={{ fontSize: 19 }}>New Quick Request</h2>
      <div className="ct__form">
        <div className="field">
          <label>Recipients ({selected.length} selected)</label>
          <input className="input" placeholder="Search contacts…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="picklist">
            {visible.map((c) => {
              const on = selected.includes(c.id);
              return (
                <label key={c.id}>
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => setSelected(on ? selected.filter((x) => x !== c.id) : [...selected, c.id])}
                  />
                  <span><b>{c.firstName} {c.lastName}</b> <span className="muted small">{c.phone}</span></span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="field">
          <label>Template</label>
          <select className="select" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.channel})</option>)}
          </select>
        </div>

        {template && (
          <div className="previewbox">
            <span className="muted small"><b>Preview · {template.channel}</b></span>
            <span>{template.body
              .replace(/\{Name\}/g, "Alex")
              .replace(/\{Review Link\}/g, link?.shortUrl ?? `review.${businessSlug()}.co/r/${businessSlug()}`)
              .replace(/\{Opt-Out Link\}/g, `${(link?.shortUrl ?? `review.${businessSlug()}.co`).split("/")[0].replace(/^review\./, "")}/optout`)
              .replace(/\{Location Name\}/g, businessName())}</span>
          </div>
        )}
      </div>

      <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
        <button className="btn btn--ghost" onClick={onClose}>Cancel</button>
        <button
          className="btn btn--brand"
          disabled={selected.length === 0 || !template || mutation.isPending}
          onClick={() =>
            mutation.mutate({
              id: `qr_${Date.now()}`,
              recipientNames: contacts.filter((c) => selected.includes(c.id)).map((c) => `${c.firstName} ${c.lastName}`),
              templateName: template!.name,
              channel: template!.channel as Channel,
              status: "Sent",
              date: new Date().toISOString().slice(0, 10),
            })
          }
        >
          {mutation.isPending ? "Sending…" : `Send to ${selected.length} contact${selected.length === 1 ? "" : "s"}`}
        </button>
      </div>
    </Overlay>
  );
}

/* ---------------- new campaign stepper ---------------- */

const STEP_NAMES = ["Name & channel", "Contact list", "Template", "Schedule", "Preview"] as const;

function NewCampaignDialog({ contacts, templates, onClose, onCreated }: {
  contacts: Contact[];
  templates: Template[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<Channel>("SMS");
  const [listType, setListType] = useState<Campaign["listType"]>("all");
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [dripOn, setDripOn] = useState(false);
  const [dripEvery, setDripEvery] = useState(30);
  const [dripUnit, setDripUnit] = useState<"minutes" | "hours" | "days">("minutes");
  const [dripSpan, setDripSpan] = useState(7);

  const mutation = useMutation({ mutationFn: apiCreateCampaign, onSuccess: onCreated });

  const listCount =
    listType === "all" ? contacts.length : listType === "not_contacted" ? Math.max(0, contacts.length - 6) : Math.min(6, contacts.length);

  const canNext =
    (step === 0 && name.trim().length > 1) ||
    (step >= 1 && step <= 3) ||
    step === 4;

  function create() {
    mutation.mutate({
      id: `cm_${Date.now()}`,
      name: name.trim(),
      channel,
      status: "Scheduled",
      listType,
      contactCount: listCount,
      delivered: 0,
      date,
      templateId,
      drip: dripOn ? { every: dripEvery, unit: dripUnit, spanDays: dripSpan } : undefined,
    });
  }

  return (
    <Overlay onClose={onClose}>
      <h2 style={{ fontSize: 19 }}>New Mass Campaign</h2>

      <div className="stepbar">
        {STEP_NAMES.map((s, i) => (
          <div key={s} className={`stepbar__i ${i === step ? "is-active" : ""} ${i < step ? "is-done" : ""}`}>
            {i + 1}. {s}
          </div>
        ))}
      </div>

      <div className="ct__form">
        {step === 0 && (
          <>
            <div className="field">
              <label>Campaign name</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. December Regulars" autoFocus />
            </div>
            <div className="field">
              <label>Channel</label>
              <div className="row wrap" style={{ gap: ".4rem" }}>
                {(["SMS", "Email", "WhatsApp", "Telegram"] as Channel[]).map((c) => (
                  <button key={c} type="button" className={`radio ${channel === c ? "is-on" : ""}`} onClick={() => setChannel(c)}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <div className="field">
            <label>Contact list</label>
            {([
              ["not_contacted", "Not Contacted", "Customers who never received a request"],
              ["all", "All Contacts", `Everyone in your book (${contacts.length})`],
              ["contacted", "Contacted", "Customers already contacted at least once"],
            ] as const).map(([value, label, desc]) => (
              <label key={value} className={`radio ${listType === value ? "is-on" : ""}`}>
                <input type="radio" checked={listType === value} onChange={() => setListType(value)} />
                <span><b>{label}</b> <span className="muted small">— {desc}</span></span>
              </label>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="field">
            <label>Template</label>
            <select className="select" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              {templates
                .filter((t) => t.channel === channel)
                .map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            {templates.filter((t) => t.channel === channel).length === 0 && (
              <p className="small" style={{ color: "var(--ds-danger)" }}>
                No {channel} template yet — create one in Templates (available: {templates.map((t) => t.channel).join(", ") || "none"}).
              </p>
            )}
          </div>
        )}

        {step === 3 && (
          <>
            <div className="field">
              <label>Schedule date</label>
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <label className={`radio ${dripOn ? "is-on" : ""}`}>
              <input type="checkbox" checked={dripOn} onChange={(e) => setDripOn(e.target.checked)} />
              <span><b>Drip mode</b> <span className="muted small">— spread sends gradually instead of all at once</span></span>
            </label>
            {dripOn && (
              <div className="row wrap" style={{ gap: ".5rem", alignItems: "flex-end" }}>
                <div className="field" style={{ width: 110 }}>
                  <label>Send every</label>
                  <input className="input" type="number" min={1} value={dripEvery} onChange={(e) => setDripEvery(Math.max(1, Number(e.target.value)))} />
                </div>
                <div className="field" style={{ width: 130 }}>
                  <label>Unit</label>
                  <select className="select" value={dripUnit} onChange={(e) => setDripUnit(e.target.value as typeof dripUnit)}>
                    <option value="minutes">minutes</option>
                    <option value="hours">hours</option>
                    <option value="days">days</option>
                  </select>
                </div>
                <div className="field" style={{ width: 140 }}>
                  <label>Spread over (days)</label>
                  <input className="input" type="number" min={1} max={30} value={dripSpan} onChange={(e) => setDripSpan(Math.min(30, Math.max(1, Number(e.target.value))))} />
                </div>
                <p className="small muted">Max 30 days · minimum interval 15 minutes (demo limits mirror the real rules).</p>
              </div>
            )}
          </>
        )}

        {step === 4 && (
          <div className="previewbox">
            <span><b>{name}</b> <span className={`badge ${channel === "SMS" ? "badge--green" : "badge--blue"}`}>{channel}</span></span>
            <span className="muted">List: <b>{listType === "all" ? "All Contacts" : listType === "not_contacted" ? "Not Contacted" : "Contacted"}</b> → {listCount} contacts</span>
            <span className="muted">Template: <b>{templates.find((t) => t.id === templateId)?.name ?? "—"}</b></span>
            <span className="muted">Sends start: <b>{date}</b>{dripOn ? ` · drip: every ${dripEvery} ${dripUnit} over ${dripSpan} days` : " · all at once"}</span>
          </div>
        )}
      </div>

      <div className="row row--between" style={{ marginTop: "1.1rem" }}>
        <button className="btn btn--ghost" onClick={() => (step === 0 ? onClose() : setStep(step - 1))}>
          {step === 0 ? "Cancel" : "← Back"}
        </button>
        {step < 4 ? (
          <button className="btn btn--brand" disabled={!canNext} onClick={() => setStep(step + 1)}>Next →</button>
        ) : (
          <button className="btn btn--brand" disabled={mutation.isPending} onClick={create}>
            {mutation.isPending ? "Scheduling…" : "Schedule campaign →"}
          </button>
        )}
      </div>
    </Overlay>
  );
}
