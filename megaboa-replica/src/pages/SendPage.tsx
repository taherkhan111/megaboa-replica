import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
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

const UNIT_KEY: Record<string, string> = {
  minutes: "send.unitMinutes",
  hours: "send.unitHours",
  days: "send.unitDays",
};

export default function SendPage() {
  const { t } = useTranslation();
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
      toast(t("send.campaignDeleted"));
    },
  });

  const noTemplates = (templates.data ?? []).length === 0;
  const noContacts = (contacts.data ?? []).length === 0;

  const quickStatusText = (s: string) =>
    s === "Delivered" ? t("send.statusDelivered") : s === "Scheduled" ? t("send.statusScheduled") : t("send.statusSent");

  const campaignStatusText = (s: Campaign["status"]) =>
    s === "Completed"
      ? t("send.statusCompleted")
      : s === "Scheduled"
        ? t("send.statusScheduled")
        : s === "Sending"
          ? t("send.statusSending")
          : t("send.statusDraft");

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("send.title")}</h1>
          <p className="muted">{t("send.desc")}</p>
        </div>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => (noTemplates ? toast(t("send.needTemplate")) : setCampaignOpen(true))}>
            {t("send.newCampaign")}
          </button>
          <button className="btn btn--brand" onClick={() => (noContacts ? toast(t("send.needContacts")) : setQuickOpen(true))}>
            {t("send.newQuick")}
          </button>
        </div>
      </div>

      <div className="tabs">
        <button className={`tabs__tab ${tab === "quick" ? "is-active" : ""}`} onClick={() => setTab("quick")}>
          {t("send.tabQuick")} <span className="badge" style={{ marginLeft: 4 }}>{quick.data?.length ?? 0}</span>
        </button>
        <button className={`tabs__tab ${tab === "campaigns" ? "is-active" : ""}`} onClick={() => setTab("campaigns")}>
          {t("send.tabCampaigns")} <span className="badge" style={{ marginLeft: 4 }}>{campaigns.data?.length ?? 0}</span>
        </button>
      </div>

      {tab === "quick" && (
        <div style={{ marginTop: "1rem" }}>
          {quick.isLoading ? <Spinner /> : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <table className="ct__table">
                <thead>
                  <tr><th>{t("send.colRecipients")}</th><th>{t("send.colTemplate")}</th><th>{t("send.colChannel")}</th><th>{t("common.status")}</th><th>{t("common.date")}</th></tr>
                </thead>
                <tbody>
                  {(quick.data ?? []).map((q) => (
                    <tr key={q.id}>
                      <td><b>{q.recipientNames.join(", ")}</b></td>
                      <td>{q.templateName}</td>
                      <td><span className={`badge ${q.channel === "SMS" ? "badge--green" : q.channel === "Email" ? "badge--blue" : "badge--brand"}`}>{q.channel}</span></td>
                      <td><span className={`badge ${q.status === "Delivered" ? "badge--green" : q.status === "Scheduled" ? "badge--blue" : ""}`}>{quickStatusText(q.status)}</span></td>
                      <td className="muted small">{q.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="muted small" style={{ marginTop: ".7rem" }}>
            {t("send.quietHours")}
          </p>
        </div>
      )}

      {tab === "campaigns" && (
        <div style={{ marginTop: "1rem" }}>
          {campaigns.isLoading ? <Spinner /> : (
            <div className="card" style={{ padding: 0, overflow: "hidden" }}>
              <table className="ct__table">
                <thead>
                  <tr><th>{t("send.colCampaign")}</th><th>{t("send.colChannel")}</th><th>{t("common.status")}</th><th>{t("send.colContacts")}</th><th>{t("send.colDelivered")}</th><th>{t("common.date")}</th><th></th></tr>
                </thead>
                <tbody>
                  {(campaigns.data ?? []).map((c) => (
                    <tr key={c.id}>
                      <td>
                        <b>{c.name}</b>
                        {c.drip && <span className="badge badge--brand" style={{ marginLeft: 6 }}>{t("send.dripBadge", { n: c.drip.every, unit: t(UNIT_KEY[c.drip.unit]) })}</span>}
                        {deleteId === c.id && (
                          <div className="row" style={{ marginTop: ".4rem" }}>
                            <span className="small muted">{t("send.deleteConfirm")}</span>
                            <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(c.id)}>{t("common.yes")}</button>
                            <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.no")}</button>
                          </div>
                        )}
                      </td>
                      <td><span className={`badge ${c.channel === "SMS" ? "badge--green" : "badge--blue"}`}>{c.channel}</span></td>
                      <td><span className={`badge ${c.status === "Completed" ? "badge--green" : c.status === "Scheduled" ? "badge--blue" : ""}`}>{campaignStatusText(c.status)}</span></td>
                      <td>{c.contactCount}</td>
                      <td>{c.delivered} / {c.contactCount}</td>
                      <td className="muted small">{c.date}</td>
                      <td>
                        <div className="row" style={{ justifyContent: "flex-end" }}>
                          <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(c.id)}>{t("common.delete")}</button>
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
            toast(t("send.quickSent"));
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
            toast(t("send.campaignScheduled"));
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
  const { t } = useTranslation();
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

  const reviewUrl = link?.shortUrl ?? `review.${businessSlug()}.co/r/${businessSlug()}`;
  const optOutUrl = `${(link?.shortUrl ?? `review.${businessSlug()}.co`).split("/")[0].replace(/^review\./, "")}/optout`;

  /** Fill the template placeholders with this contact's real details. */
  function messageFor(c: Contact): string {
    return (template?.body ?? "")
      .replace(/\{Name\}/g, c.firstName)
      .replace(/\{Review Link\}/g, reviewUrl)
      .replace(/\{Opt-Out Link\}/g, optOutUrl)
      .replace(/\{Location Name\}/g, businessName());
  }

  /** Log the quick request in-app (history row) after a deep-link hand-off. */
  function logSend(c: Contact, channel: Channel) {
    mutation.mutate({
      id: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      recipientNames: [`${c.firstName} ${c.lastName}`],
      templateName: template!.name,
      channel,
      status: "Sent",
      date: new Date().toISOString().slice(0, 10),
    });
  }

  /** WhatsApp deep link — opens wa.me prefilled; the user presses send there. */
  function openWhatsApp(c: Contact) {
    const digits = c.phone.replace(/\D/g, "");
    if (!digits) return toast(t("send.noPhone", { name: c.firstName }));
    window.open(`https://wa.me/${digits}?text=${encodeURIComponent(messageFor(c))}`, "_blank", "noopener,noreferrer");
    logSend(c, "WhatsApp");
    toast(t("send.openedToast", { name: c.firstName, channel: "WhatsApp" }));
  }

  /** Email deep link — hands the prefilled message to the user's mail app. */
  function openEmail(c: Contact) {
    if (!c.email) return toast(t("send.noEmail", { name: c.firstName }));
    const subject = (template?.subject || t("send.mailSubject", { business: businessName() }))
      .replace(/\{Name\}/g, c.firstName)
      .replace(/\{Location Name\}/g, businessName());
    window.location.href = `mailto:${c.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(messageFor(c))}`;
    logSend(c, "Email");
    toast(t("send.openedToast", { name: c.firstName, channel: "Email" }));
  }

  return (
    <Overlay onClose={onClose}>
      <h2 style={{ fontSize: 19 }}>{t("send.quickDialogTitle")}</h2>
      <div className="ct__form">
        <div className="field">
          <label>{t("send.recipientsSelected", { count: selected.length })}</label>
          <input className="input" placeholder={t("send.searchContacts")} value={search} onChange={(e) => setSearch(e.target.value)} />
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
                  <span><b>{c.firstName} {c.lastName}</b> <span className="muted small">{c.phone || c.email}</span></span>
                  {template && (
                    <span className="row" style={{ marginLeft: "auto", gap: 4 }}>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          openWhatsApp(c);
                        }}
                      >
                        {t("send.whatsAppBtn")}
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          openEmail(c);
                        }}
                      >
                        {t("send.emailBtn")}
                      </button>
                    </span>
                  )}
                </label>
              );
            })}
          </div>
          <p className="small muted">{t("send.deepLinkHint")}</p>
        </div>

        <div className="field">
          <label>{t("send.templateLabel")}</label>
          <select className="select" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.channel})</option>)}
          </select>
        </div>

        {template && (
          <div className="previewbox">
            <span className="muted small"><b>{t("send.previewLabel", { channel: template.channel })}</b></span>
            <span>{template.body
              .replace(/\{Name\}/g, "Alex")
              .replace(/\{Review Link\}/g, reviewUrl)
              .replace(/\{Opt-Out Link\}/g, optOutUrl)
              .replace(/\{Location Name\}/g, businessName())}</span>
          </div>
        )}
      </div>

      <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
        <button className="btn btn--ghost" onClick={onClose}>{t("common.cancel")}</button>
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
          {mutation.isPending ? t("send.sending") : t("send.sendToCount", { count: selected.length })}
        </button>
      </div>
    </Overlay>
  );
}

/* ---------------- new campaign stepper ---------------- */

const STEP_NAMES = ["stepNameChannel", "stepContactList", "stepTemplate", "stepSchedule", "stepPreview"] as const;

function NewCampaignDialog({ contacts, templates, onClose, onCreated }: {
  contacts: Contact[];
  templates: Template[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t } = useTranslation();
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
      <h2 style={{ fontSize: 19 }}>{t("send.campaignDialogTitle")}</h2>

      <div className="stepbar">
        {STEP_NAMES.map((s, i) => (
          <div key={s} className={`stepbar__i ${i === step ? "is-active" : ""} ${i < step ? "is-done" : ""}`}>
            {i + 1}. {t(`send.${s}`)}
          </div>
        ))}
      </div>

      <div className="ct__form">
        {step === 0 && (
          <>
            <div className="field">
              <label>{t("send.campaignName")}</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("send.campaignNamePlaceholder")} autoFocus />
            </div>
            <div className="field">
              <label>{t("send.channelLabel")}</label>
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
            <label>{t("send.contactListLabel")}</label>
            {([
              ["not_contacted", t("send.listNotContacted"), t("send.listNotContactedDesc")],
              ["all", t("send.listAll"), t("send.listAllDesc", { n: contacts.length })],
              ["contacted", t("send.listContacted"), t("send.listContactedDesc")],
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
            <label>{t("send.templateLabel")}</label>
            <select className="select" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
              {templates
                .filter((t) => t.channel === channel)
                .map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            {templates.filter((t) => t.channel === channel).length === 0 && (
              <p className="small" style={{ color: "var(--ds-danger)" }}>
                {t("send.noChannelTemplate", { channel, list: templates.map((tpl) => tpl.channel).join(", ") || t("send.noChannels") })}
              </p>
            )}
          </div>
        )}

        {step === 3 && (
          <>
            <div className="field">
              <label>{t("send.scheduleDate")}</label>
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <label className={`radio ${dripOn ? "is-on" : ""}`}>
              <input type="checkbox" checked={dripOn} onChange={(e) => setDripOn(e.target.checked)} />
              <span><b>{t("send.dripMode")}</b> <span className="muted small">{t("send.dripDesc")}</span></span>
            </label>
            {dripOn && (
              <div className="row wrap" style={{ gap: ".5rem", alignItems: "flex-end" }}>
                <div className="field" style={{ width: 110 }}>
                  <label>{t("send.sendEvery")}</label>
                  <input className="input" type="number" min={1} value={dripEvery} onChange={(e) => setDripEvery(Math.max(1, Number(e.target.value)))} />
                </div>
                <div className="field" style={{ width: 130 }}>
                  <label>{t("send.unitLabel")}</label>
                  <select className="select" value={dripUnit} onChange={(e) => setDripUnit(e.target.value as typeof dripUnit)}>
                    <option value="minutes">{t("send.unitMinutes")}</option>
                    <option value="hours">{t("send.unitHours")}</option>
                    <option value="days">{t("send.unitDays")}</option>
                  </select>
                </div>
                <div className="field" style={{ width: 140 }}>
                  <label>{t("send.spreadOver")}</label>
                  <input className="input" type="number" min={1} max={30} value={dripSpan} onChange={(e) => setDripSpan(Math.min(30, Math.max(1, Number(e.target.value))))} />
                </div>
                <p className="small muted">{t("send.dripLimitsNote")}</p>
              </div>
            )}
          </>
        )}

        {step === 4 && (
          <div className="previewbox">
            <span><b>{name}</b> <span className={`badge ${channel === "SMS" ? "badge--green" : "badge--blue"}`}>{channel}</span></span>
            <span className="muted">{t("send.listPrefix")} <b>{listType === "all" ? t("send.listAll") : listType === "not_contacted" ? t("send.listNotContacted") : t("send.listContacted")}</b> → {t("send.contactCount", { count: listCount })}</span>
            <span className="muted">{t("send.templatePrefix")} <b>{templates.find((t) => t.id === templateId)?.name ?? "—"}</b></span>
            <span className="muted">{t("send.sendsStartPrefix")} <b>{date}</b>{dripOn ? t("send.dripSummary", { n: dripEvery, unit: t(UNIT_KEY[dripUnit]), days: dripSpan }) : t("send.allAtOnce")}</span>
          </div>
        )}
      </div>

      <div className="row row--between" style={{ marginTop: "1.1rem" }}>
        <button className="btn btn--ghost" onClick={() => (step === 0 ? onClose() : setStep(step - 1))}>
          {step === 0 ? t("common.cancel") : t("send.back")}
        </button>
        {step < 4 ? (
          <button className="btn btn--brand" disabled={!canNext} onClick={() => setStep(step + 1)}>{t("send.next")}</button>
        ) : (
          <button className="btn btn--brand" disabled={mutation.isPending} onClick={create}>
            {mutation.isPending ? t("send.scheduling") : t("send.scheduleCampaign")}
          </button>
        )}
      </div>
    </Overlay>
  );
}
