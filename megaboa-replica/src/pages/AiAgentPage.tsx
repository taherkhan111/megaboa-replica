import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  apiBulkReplyTargets,
  apiGetAgentSettings,
  apiGetBulkReply,
  apiResetBulkReply,
  apiSaveAgentSettings,
  apiStartBulkReply,
  apiStopBulkReply,
  apiBulkReplyTick,
} from "../lib/agentApi";
import { apiGetReviews } from "../lib/coreApi";
import type { AgentId, AgentSettings, BulkReplyJob, Review } from "../types";
import { Spinner, useToast } from "../components/ui";
import { FeedTab, LibraryTab, PublishTab, TopicsTab } from "./agentTabs";

const AGENTS: { id: AgentKey; title: string; emoji: string; description: string }[] = [
  {
    id: "seo",
    title: "aiagent.agentSeoTitle",
    emoji: "💬",
    description: "aiagent.agentSeoDesc",
  },
  {
    id: "social",
    title: "aiagent.agentSocialTitle",
    emoji: "📣",
    description: "aiagent.agentSocialDesc",
  },
  {
    id: "geo",
    title: "aiagent.agentGeoTitle",
    emoji: "✍️",
    description: "aiagent.agentGeoDesc",
  },
  {
    id: "campaigns",
    title: "aiagent.agentCampaignsTitle",
    emoji: "🚀",
    description: "aiagent.agentCampaignsDesc",
  },
];

type AgentKey = AgentId;

const TONES = [
  ["formal", "aiagent.toneFormal", "aiagent.toneFormalDesc"],
  ["informal", "aiagent.toneInformal", "aiagent.toneInformalDesc"],
  ["professional", "aiagent.toneProfessional", "aiagent.toneProfessionalDesc"],
  ["friendly", "aiagent.toneFriendly", "aiagent.toneFriendlyDesc"],
  ["empathetic", "aiagent.toneEmpathetic", "aiagent.toneEmpatheticDesc"],
  ["enthusiastic", "aiagent.toneEnthusiastic", "aiagent.toneEnthusiasticDesc"],
  ["neutral", "aiagent.toneNeutral", "aiagent.toneNeutralDesc"],
  ["proactive", "aiagent.toneProactive", "aiagent.toneProactiveDesc"],
  ["grateful", "aiagent.toneGrateful", "aiagent.toneGratefulDesc"],
  ["promotional", "aiagent.tonePromotional", "aiagent.tonePromotionalDesc"],
  ["reassuring", "aiagent.toneReassuring", "aiagent.toneReassuringDesc"],
  ["informative", "aiagent.toneInformative", "aiagent.toneInformativeDesc"],
] as const;

const LENGTHS = ["Short", "Normal", "Long"] as const;
const LENGTH_LABEL: Record<string, string> = {
  Short: "aiagent.lengthShort",
  Normal: "aiagent.lengthNormal",
  Long: "aiagent.lengthLong",
};
const FREQUENCIES: [string, string][] = [
  ["1d", "aiagent.freqDaily"], ["3d", "aiagent.freqEvery3Days"], ["7d", "aiagent.freqWeekly"],
  ["14d", "aiagent.freqBiweekly"], ["1m", "aiagent.freqMonthly"],
];
const LANGUAGES = ["English", "Spanish", "French", "German", "Italian", "Portuguese"];
const LANGUAGE_LABEL: Record<string, string> = {
  English: "aiagent.langEnglish",
  Spanish: "aiagent.langSpanish",
  French: "aiagent.langFrench",
  German: "aiagent.langGerman",
  Italian: "aiagent.langItalian",
  Portuguese: "aiagent.langPortuguese",
};
const IMAGE_STYLES = ["Photorealistic", "Cartoon", "3D", "Pixel Art", "From library"] as const;
const IMAGE_STYLE_LABEL: Record<string, string> = {
  Photorealistic: "aiagent.imageStylePhotorealistic",
  Cartoon: "aiagent.imageStyleCartoon",
  "3D": "aiagent.imageStyle3d",
  "Pixel Art": "aiagent.imageStylePixelArt",
  "From library": "aiagent.imageStyleFromLibrary",
};
const PLATFORMS = ["Facebook", "Instagram", "Google"];
const CHANNELS = ["SMS", "Email", "WhatsApp", "Telegram"] as const;
const CHANNEL_LABEL: Record<string, string> = {
  SMS: "aiagent.channelSms",
  Email: "aiagent.channelEmail",
  WhatsApp: "aiagent.channelWhatsApp",
  Telegram: "aiagent.channelTelegram",
};
const POST_TYPES: [string, string][] = [
  ["Post", "aiagent.postTypePost"],
  ["Story", "aiagent.postTypeStory"],
  ["Both", "aiagent.postTypeBoth"],
];
const DELAY_UNIT_LABEL: Record<string, string> = {
  minutes: "aiagent.unitMinutes",
  hours: "aiagent.unitHours",
  days: "aiagent.unitDays",
};

type TabId = "setup" | "feed" | "bulk" | "topics" | "publish" | "library";

function tabsFor(agent: AgentKey): TabId[] {
  if (agent === "seo") return ["setup", "feed", "bulk"];
  if (agent === "social") return ["setup", "feed"];
  if (agent === "campaigns") return ["setup"];
  return ["topics", "setup", "publish", "feed", "library"];
}

const TAB_META: Record<TabId, { title: string; description: string }> = {
  setup: { title: "aiagent.tabSetupTitle", description: "aiagent.tabSetupDesc" },
  feed: { title: "aiagent.tabFeedTitle", description: "aiagent.tabFeedDesc" },
  bulk: { title: "aiagent.tabBulkTitle", description: "aiagent.tabBulkDesc" },
  topics: { title: "aiagent.tabTopicsTitle", description: "aiagent.tabTopicsDesc" },
  publish: { title: "aiagent.tabPublishTitle", description: "aiagent.tabPublishDesc" },
  library: { title: "aiagent.tabLibraryTitle", description: "aiagent.tabLibraryDesc" },
};

const AGENT_IDS: AgentKey[] = ["seo", "social", "geo", "campaigns"];

export default function AiAgentPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { agent: agentParam } = useParams();
  const agent: AgentKey = AGENT_IDS.includes(agentParam as AgentKey) ? (agentParam as AgentKey) : "seo";
  const [tab, setTab] = useState<TabId>("setup");
  const lastAgent = useRef<AgentKey>(agent);

  const { data: settings, isLoading } = useQuery({ queryKey: ["agentSettings"], queryFn: apiGetAgentSettings });
  const { data: reviews = [] } = useQuery({ queryKey: ["reviews"], queryFn: apiGetReviews });

  useEffect(() => {
    if (lastAgent.current !== agent) {
      lastAgent.current = agent;
      setTab(tabsFor(agent)[0]);
    } else if (!tabsFor(agent).includes(tab)) {
      setTab(tabsFor(agent)[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent]);

  const setAgent = (id: AgentKey) => navigate(`/ai-agent/${id}`);

  const saveMutation = useMutation({
    mutationFn: apiSaveAgentSettings,
    onSuccess: (next) => {
      queryClient.setQueryData(["agentSettings"], next);
      toast(t("aiagent.settingsUpdated", {
        name: t(AGENTS.find((a) => a.id === agent)?.title ?? "aiagent.agentFallback"),
      }));
    },
  });

  if (isLoading || !settings) return <Spinner label={t("aiagent.loadingAgents")} />;

  const tabs = tabsFor(agent);

  return (
    <div>
      <div style={{ marginBottom: "1rem" }}>
        <h1 style={{ fontSize: 26 }}>{t("aiagent.pageHeading")}</h1>
        <p className="muted">{t("aiagent.pageDesc")}</p>
      </div>

      {/* agent switcher cards */}
      <div className="grid grid--2" style={{ marginBottom: "1.1rem" }}>
        {AGENTS.map((a) => {
          const on = settings[a.id].enabled;
          const active = agent === a.id;
          return (
            <button
              key={a.id}
              className="card"
              style={{
                textAlign: "left",
                cursor: "pointer",
                borderColor: active ? "var(--brand)" : undefined,
                borderWidth: active ? 2 : 1,
                background: active ? "var(--brand-tint)" : undefined,
              }}
              onClick={() => setAgent(a.id)}
            >
              <div className="row row--between">
                <span style={{ fontSize: 20 }}>{a.emoji}</span>
                <span className={`badge ${on ? "badge--green" : ""}`}>{on ? t("aiagent.enabled") : t("aiagent.disabled")}</span>
              </div>
              <div className="card__title" style={{ marginTop: ".4rem" }}>{t(a.title)}</div>
              <p className="small muted" style={{ margin: 0 }}>{t(a.description)}</p>
            </button>
          );
        })}
      </div>

      {/* tabs */}
      <div className="tabs" style={{ marginTop: 0 }}>
        {tabs.map((tabId) => (
          <button key={tabId} className={`tabs__tab ${tab === tabId ? "is-active" : ""}`} onClick={() => setTab(tabId)}>
            {t(TAB_META[tabId].title)}
          </button>
        ))}
      </div>
      <p className="small muted" style={{ margin: ".55rem 0 0" }}>{t(TAB_META[tab].description)}</p>

      {tab === "setup" && (
        <SetupTab
          agent={agent}
          settings={settings}
          onSave={(next) => saveMutation.mutate(next)}
          saving={saveMutation.isPending}
        />
      )}
      {tab === "feed" && <FeedTab agent={agent} />}
      {tab === "bulk" && <BulkReplyTab settings={settings} reviews={reviews} />}
      {tab === "topics" && <TopicsTab />}
      {tab === "publish" && <PublishTab />}
      {tab === "library" && <LibraryTab />}
    </div>
  );
}

/* ---------------- Setup forms ---------------- */

function Toggle({ label, description, checked, onChange }: {
  label: string; description?: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <label className="row row--between lk__toggle" style={{ alignItems: "flex-start" }}>
      <span>
        <b className="small">{label}</b>
        {description && <span className="small muted" style={{ display: "block", fontWeight: 400 }}>{description}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 3 }} />
    </label>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
    </div>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: React.ReactNode }) {
  return (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
      {options}
    </select>
  );
}

function SetupTab({ agent, settings, onSave, saving }: {
  agent: AgentKey;
  settings: AgentSettings;
  onSave: (next: AgentSettings) => void;
  saving: boolean;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<AgentSettings>(settings);
  const [keyword, setKeyword] = useState("");
  useEffect(() => setDraft(settings), [settings]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const patch = (part: Partial<AgentSettings>) => setDraft({ ...draft, ...part });
  const toneDescKey = TONES.find((entry) => entry[0] === (agent === "seo" ? draft.seo.tone : agent === "social" ? draft.social.tone : draft.geo.tone))?.[2];

  if (agent === "campaigns") {
    const s = draft.campaigns;
    const channels = s.channels;
    const listId = s.listId;
    const delayTotalMin =
      s.delayUnit === "minutes" ? s.delayAmount
      : s.delayUnit === "hours" ? s.delayAmount * 60
      : s.delayAmount * 1440;
    const tooShort = delayTotalMin < 15;
    return (
      <div className="grid" style={{ marginTop: "1rem" }}>
        <div className="card">
          <div className="card__title">{t("aiagent.campaignsCardTitle")}</div>
          <div className="ct__form">
            <Toggle label={t("aiagent.enableCampaigns")} description={t("aiagent.enableCampaignsDesc")}
              checked={s.enabled} onChange={(v) => patch({ campaigns: { ...s, enabled: v } })} />

            <div className="field">
              <label>{t("aiagent.selectChannels")}</label>
              <div className="row wrap" style={{ gap: ".5rem" }}>
                {CHANNELS.map((c) => (
                  <label key={c} className="row small" style={{ gap: ".4rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={channels.includes(c)}
                      onChange={(e) => patch({
                        campaigns: { ...s, channels: e.target.checked ? [...channels, c] : channels.filter((x) => x !== c) },
                      })} />
                    {t(CHANNEL_LABEL[c])}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid--2">
              <Field label={t("aiagent.selectContactList")}>
                <Select value={listId} onChange={(v) => patch({ campaigns: { ...s, listId: v } })}
                  options={<>
                    <option value="">{t("aiagent.listAll")}</option>
                    <option value="new">{t("aiagent.listNew")}</option>
                    <option value="vip">{t("aiagent.listVip")}</option>
                  </>} />
              </Field>
              <Field label={t("aiagent.selectTemplate")}>
                <Select value={s.templateId} onChange={(v) => patch({ campaigns: { ...s, templateId: v } })}
                  options={<>
                    <option value="">{t("aiagent.templateQuick")}</option>
                    <option value="t1">{t("aiagent.templateVisit")}</option>
                    <option value="t2">{t("aiagent.templateFeedback")}</option>
                    <option value="t3">{t("aiagent.templateShare")}</option>
                  </>} />
              </Field>
              <Field label={t("aiagent.triggerLabel")}>
                <Select value={s.trigger} onChange={(v) => patch({ campaigns: { ...s, trigger: v as typeof s.trigger } })}
                  options={<>
                    <option value="added_date">{t("aiagent.triggerAddedDate")}</option>
                    <option value="service_date">{t("aiagent.triggerServiceDate")}</option>
                  </>} />
              </Field>
              <Field label={t("aiagent.sendAfter")}>
                <div className="row" style={{ gap: ".4rem" }}>
                  <input className="input" type="number" min={1} style={{ flex: 1 }} value={s.delayAmount}
                    onChange={(e) => patch({ campaigns: { ...s, delayAmount: Math.max(1, Number(e.target.value) || 1) } })} />
                  <Select value={s.delayUnit} onChange={(v) => patch({ campaigns: { ...s, delayUnit: v as typeof s.delayUnit } })}
                    options={["minutes", "hours", "days"].map((u) => <option key={u} value={u}>{t(DELAY_UNIT_LABEL[u])}</option>)} />
                </div>
              </Field>
            </div>
            <p className="small" style={{ margin: "-.4rem 0 0", color: tooShort ? "var(--ds-main-red)" : undefined }}>
              {tooShort
                ? t("aiagent.delayTooShort")
                : t("aiagent.delayHint", {
                  amount: s.delayAmount,
                  unit: t(DELAY_UNIT_LABEL[s.delayUnit]),
                  after: s.trigger === "added_date" ? t("aiagent.afterContactAdded") : t("aiagent.afterServiceDate"),
                })}
            </p>
          </div>
        </div>
        <SaveBar dirty={dirty} saving={saving} disabled={tooShort} onSave={() => onSave(draft)} />
      </div>
    );
  }

  if (agent === "seo") {
    const s = draft.seo;
    return (
      <div className="grid" style={{ marginTop: "1rem" }}>
        <div className="card">
          <div className="card__title">{t("aiagent.seoCardTitle")}</div>
          <div className="ct__form">
            <Toggle label={t("aiagent.enableSeo")} description={t("aiagent.enableSeoDesc")}
              checked={s.enabled} onChange={(v) => patch({ seo: { ...s, enabled: v } })} />
            <Toggle label={t("aiagent.overrideManual")} description={t("aiagent.overrideManualSeoDesc")}
              checked={s.overrideManual} onChange={(v) => patch({ seo: { ...s, overrideManual: v } })} />

            <div className="grid grid--2">
              <Field label={t("aiagent.selectReplyTone")}>
                <Select value={s.tone} onChange={(v) => patch({ seo: { ...s, tone: v } })}
                  options={TONES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)} />
              </Field>
              <Field label={t("aiagent.selectReplyLength")}>
                <Select value={s.length} onChange={(v) => patch({ seo: { ...s, length: v as typeof s.length } })}
                  options={LENGTHS.map((l) => <option key={l} value={l}>{t(LENGTH_LABEL[l])}</option>)} />
              </Field>
              <Field label={t("aiagent.selectReplyLanguage")}>
                <Select value={s.language} onChange={(v) => patch({ seo: { ...s, language: v } })}
                  options={LANGUAGES.map((l) => <option key={l} value={l}>{t(LANGUAGE_LABEL[l])}</option>)} />
              </Field>
              <Field label={t("aiagent.selectRatingThreshold")}>
                <Select value={String(s.ratingThreshold)} onChange={(v) => patch({ seo: { ...s, ratingThreshold: Number(v) } })}
                  options={[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{t("aiagent.andUp", { n })}</option>)} />
              </Field>
            </div>
            <p className="small muted" style={{ margin: "-.4rem 0 0" }}>
              {t("aiagent.seoThresholdHint", { tone: toneDescKey ? t(toneDescKey) : "", stars: s.ratingThreshold })}
            </p>

            <div className="field">
              <label>{t("aiagent.keywordsLabel")}</label>
              <div className="row wrap" style={{ gap: ".4rem", marginBottom: ".4rem" }}>
                {s.keywords.map((k) => (
                  <span key={k} className="badge badge--brand" style={{ cursor: "pointer" }}
                    onClick={() => patch({ seo: { ...s, keywords: s.keywords.filter((x) => x !== k) } })}>
                    {k} ✕
                  </span>
                ))}
                {s.keywords.length === 0 && <span className="small muted">{t("aiagent.noKeywords")}</span>}
              </div>
              <div className="row" style={{ gap: ".4rem" }}>
                <input className="input" style={{ flex: 1 }} value={keyword} placeholder={t("aiagent.addKeywordPlaceholder")}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && keyword.trim()) {
                      e.preventDefault();
                      patch({ seo: { ...s, keywords: [...s.keywords, keyword.trim()] } });
                      setKeyword("");
                    }
                  }} />
                <button className="btn btn--soft btn--sm" disabled={!keyword.trim()}
                  onClick={() => { patch({ seo: { ...s, keywords: [...s.keywords, keyword.trim()] } }); setKeyword(""); }}>
                  {t("common.add")}
                </button>
              </div>
            </div>

            <Field label={t("aiagent.additionalInstructions")}>
              <textarea className="textarea" rows={3} maxLength={500} value={s.notes}
                placeholder={t("aiagent.instructionsPlaceholder")}
                onChange={(e) => patch({ seo: { ...s, notes: e.target.value } })} />
              <span className="small muted">{t("aiagent.charsMax", { used: s.notes.length })}</span>
            </Field>
          </div>
        </div>

        <SaveBar dirty={dirty} saving={saving} onSave={() => onSave(draft)} />
      </div>
    );
  }

  if (agent === "social") {
    const s = draft.social;
    return (
      <div className="grid" style={{ marginTop: "1rem" }}>
        <div className="card">
          <div className="card__title">{t("aiagent.socialCardTitle")}</div>
          <div className="ct__form">
            <Toggle label={t("aiagent.enableSocial")} description={t("aiagent.enableSocialDesc")}
              checked={s.enabled} onChange={(v) => patch({ social: { ...s, enabled: v } })} />
            <Toggle label={t("aiagent.overrideManual")} description={t("aiagent.overrideManualSocialDesc")}
              checked={s.overrideManual} onChange={(v) => patch({ social: { ...s, overrideManual: v } })} />

            <div className="field">
              <label>{t("aiagent.selectPlatforms")}</label>
              <div className="row wrap" style={{ gap: ".5rem" }}>
                {PLATFORMS.map((p) => (
                  <label key={p} className="row small" style={{ gap: ".4rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={s.platforms.includes(p)}
                      onChange={(e) => patch({
                        social: { ...s, platforms: e.target.checked ? [...s.platforms, p] : s.platforms.filter((x) => x !== p) },
                      })} />
                    {p}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid--2">
              <Field label={t("aiagent.selectPostType")}>
                <Select value={s.postType} onChange={(v) => patch({ social: { ...s, postType: v as typeof s.postType } })}
                  options={POST_TYPES.map(([v, k]) => <option key={v} value={v}>{t(k)}</option>)} />
              </Field>
              <Field label={t("aiagent.selectCaptionTone")}>
                <Select value={s.tone} onChange={(v) => patch({ social: { ...s, tone: v } })}
                  options={TONES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)} />
              </Field>
              <Field label={t("aiagent.selectCaptionLength")}>
                <Select value={s.length} onChange={(v) => patch({ social: { ...s, length: v as typeof s.length } })}
                  options={LENGTHS.map((l) => <option key={l} value={l}>{t(LENGTH_LABEL[l])}</option>)} />
              </Field>
              <Field label={t("aiagent.selectShareFrequency")}>
                <Select value={s.frequency} onChange={(v) => patch({ social: { ...s, frequency: v } })}
                  options={FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)} />
              </Field>
              <Field label={t("aiagent.selectCaptionLanguage")}>
                <Select value={s.language} onChange={(v) => patch({ social: { ...s, language: v } })}
                  options={LANGUAGES.map((l) => <option key={l} value={l}>{t(LANGUAGE_LABEL[l])}</option>)} />
              </Field>
              <Field label={t("aiagent.selectRatingThreshold")}>
                <Select value={String(s.ratingThreshold)} onChange={(v) => patch({ social: { ...s, ratingThreshold: Number(v) } })}
                  options={[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{t("aiagent.andUp", { n })}</option>)} />
              </Field>
            </div>
            <p className="small muted" style={{ margin: "-.4rem 0 0" }}>
              {t("aiagent.socialThresholdBefore", { stars: s.ratingThreshold })}<b>{t("aiagent.postTypeBoth")}</b>{t("aiagent.socialThresholdAfter")}
            </p>

            <Field label={t("aiagent.additionalInstructions")}>
              <textarea className="textarea" rows={3} maxLength={500} value={s.notes}
                placeholder={t("aiagent.instructionsPlaceholder")}
                onChange={(e) => patch({ social: { ...s, notes: e.target.value } })} />
              <span className="small muted">{t("aiagent.charsMax", { used: s.notes.length })}</span>
            </Field>
          </div>
        </div>
        <SaveBar dirty={dirty} saving={saving} onSave={() => onSave(draft)} />
      </div>
    );
  }

  const s = draft.geo;
  return (
    <div className="grid" style={{ marginTop: "1rem" }}>
      <div className="card">
        <div className="card__title">{t("aiagent.geoCardTitle")}</div>
        <div className="ct__form">
          <Toggle label={t("aiagent.enableGeo")} description={t("aiagent.enableGeoDesc")}
            checked={s.enabled} onChange={(v) => patch({ geo: { ...s, enabled: v } })} />
          <Toggle label={t("aiagent.autoApprove")} description={t("aiagent.autoApproveDesc")}
            checked={s.autoApprove} onChange={(v) => patch({ geo: { ...s, autoApprove: v } })} />
          <Toggle label={t("aiagent.shareOnSocial")} description={t("aiagent.shareOnSocialDesc")}
            checked={s.shareOnSocial} onChange={(v) => patch({ geo: { ...s, shareOnSocial: v } })} />
          {s.shareOnSocial && (
            <div className="field">
              <label>{t("aiagent.selectPlatforms")}</label>
              <div className="row wrap" style={{ gap: ".5rem" }}>
                {PLATFORMS.map((p) => (
                  <label key={p} className="row small" style={{ gap: ".4rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={s.platforms.includes(p)}
                      onChange={(e) => patch({
                        geo: { ...s, platforms: e.target.checked ? [...s.platforms, p] : s.platforms.filter((x) => x !== p) },
                      })} />
                    {p}
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid--2">
            <Field label={t("aiagent.selectArticleTone")}>
              <Select value={s.tone} onChange={(v) => patch({ geo: { ...s, tone: v } })}
                options={TONES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)} />
            </Field>
            <Field label={t("aiagent.selectArticleLength")}>
              <Select value={s.length} onChange={(v) => patch({ geo: { ...s, length: v as typeof s.length } })}
                options={LENGTHS.map((l) => <option key={l} value={l}>{t(LENGTH_LABEL[l])}</option>)} />
            </Field>
            <Field label={t("aiagent.selectArticleLanguage")}>
              <Select value={s.language} onChange={(v) => patch({ geo: { ...s, language: v } })}
                options={LANGUAGES.map((l) => <option key={l} value={l}>{t(LANGUAGE_LABEL[l])}</option>)} />
            </Field>
            <Field label={t("aiagent.selectGenerationFrequency")}>
              <Select value={s.frequency} onChange={(v) => patch({ geo: { ...s, frequency: v } })}
                options={FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)} />
            </Field>
            <Field label={t("aiagent.selectRatingThreshold")}>
              <Select value={String(s.ratingThreshold)} onChange={(v) => patch({ geo: { ...s, ratingThreshold: Number(v) } })}
                options={[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{t("aiagent.andUp", { n })}</option>)} />
            </Field>
            <Field label={t("aiagent.selectImageStyle")}>
              <Select value={s.imageStyle} onChange={(v) => patch({ geo: { ...s, imageStyle: v as typeof s.imageStyle } })}
                options={IMAGE_STYLES.map((l) => <option key={l} value={l}>{t(IMAGE_STYLE_LABEL[l])}</option>)} />
            </Field>
          </div>
          <p className="small muted" style={{ margin: "-.4rem 0 0" }}>
            {t("aiagent.geoThresholdHint")}
          </p>

          <Toggle label={t("aiagent.noCover")} description={t("aiagent.noCoverDesc")}
            checked={s.noCover} onChange={(v) => patch({ geo: { ...s, noCover: v } })} />

          <Field label={t("aiagent.additionalInstructions")}>
            <textarea className="textarea" rows={3} maxLength={500} value={s.notes}
              placeholder={t("aiagent.notesPlaceholder")}
              onChange={(e) => patch({ geo: { ...s, notes: e.target.value } })} />
            <span className="small muted">{t("aiagent.charsMax", { used: s.notes.length })}</span>
          </Field>
        </div>
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={() => onSave(draft)} />
    </div>
  );
}

function SaveBar({ dirty, saving, disabled, onSave }: { dirty: boolean; saving: boolean; disabled?: boolean; onSave: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
      {dirty && <span className="small muted">{t("common.unsavedChanges")}</span>}
      <button className="btn btn--brand" disabled={!dirty || saving || disabled} onClick={onSave}>
        {saving ? t("common.saving") : t("common.saveSettings")}
      </button>
    </div>
  );
}

/* ---------------- Bulk Reply ---------------- */

const STATUS_LABEL: Record<BulkReplyJob["status"], string> = {
  stopped: "aiagent.statusStopped",
  pending: "aiagent.statusPending",
  inProgress: "aiagent.statusInProgress",
  completed: "aiagent.statusCompleted",
  failed: "aiagent.statusFailed",
  completedWithErrors: "aiagent.statusCompletedWithErrors",
};

function BulkReplyTab({ settings, reviews }: { settings: AgentSettings; reviews: Review[] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: job, isLoading } = useQuery({ queryKey: ["bulkReply"], queryFn: apiGetBulkReply });
  const [targets, setTargets] = useState<Review[]>([]);

  useEffect(() => {
    apiBulkReplyTargets(reviews).then(setTargets);
  }, [reviews]);

  const setJob = (next: BulkReplyJob) => {
    queryClient.cancelQueries({ queryKey: ["bulkReply"] });
    queryClient.setQueryData(["bulkReply"], next);
  };

  const startMutation = useMutation({
    mutationFn: async () => {
      if (!settings.seo.enabled) throw new Error("disabled");
      return apiStartBulkReply(targets);
    },
    onSuccess: (next) => { setJob(next); toast(t("aiagent.bulkStarted")); },
    onError: (e) => toast(e.message === "disabled"
      ? t("aiagent.bulkStartDisabled")
      : t("aiagent.bulkStartError")),
  });

  const stopMutation = useMutation({
    mutationFn: (j: BulkReplyJob) => apiStopBulkReply(j),
    onSuccess: (next) => { setJob(next); toast(t("aiagent.bulkStopped")); },
  });

  const resetMutation = useMutation({ mutationFn: apiResetBulkReply, onSuccess: setJob });

  // drive the simulation while the job is running
  useEffect(() => {
    if (!job || job.status !== "inProgress") return;
    let cancelled = false;
    const tick = async () => {
      const { job: next } = await apiBulkReplyTick(job);
      if (cancelled) return;
      setJob(next);
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
      queryClient.invalidateQueries({ queryKey: ["agentActivities"] });
    };
    const timer = window.setTimeout(tick, 900);
    return () => { cancelled = true; window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);

  if (isLoading || !job) return <Spinner label={t("aiagent.loadingBulk")} />;

  const running = job.status === "inProgress" || job.status === "pending";
  const pct = job.planned > 0 ? Math.round((job.current / job.planned) * 100) : 0;

  return (
    <div className="grid" style={{ marginTop: "1rem" }}>
      <div className="card">
        <div className="row row--between wrap" style={{ gap: ".6rem" }}>
          <div className="card__title" style={{ margin: 0 }}>{t("aiagent.bulkCardTitle")}</div>
          <span className={`badge ${job.status === "completed" ? "badge--green" : running ? "badge--blue" : job.status === "failed" ? "badge--red" : ""}`}>
            {t(STATUS_LABEL[job.status])}
          </span>
        </div>
        <p className="small muted" style={{ margin: ".5rem 0 .8rem" }}>
          {t("aiagent.bulkDescBefore")} <strong>{t("aiagent.bulkDescStrong")}</strong> {t("aiagent.bulkDescAfter")}
        </p>

        <div className="row wrap" style={{ gap: ".5rem", marginBottom: ".8rem" }}>
          {job.status === "inProgress" || job.status === "pending" ? (
            <button className="btn btn--danger" onClick={() => stopMutation.mutate(job)} disabled={stopMutation.isPending}>
              {t("aiagent.stopBtn")}
            </button>
          ) : (
            <button className="btn btn--brand" onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
              {job.status === "completed" ? t("aiagent.restartBtn") : t("aiagent.startBtn")}
            </button>
          )}
          {job.status !== "stopped" && job.current === 0 && (
            <button className="btn btn--ghost" onClick={() => resetMutation.mutate()}>{t("common.reset")}</button>
          )}
          <span className="small muted" style={{ alignSelf: "center" }}>
            {t("aiagent.unrepliedEligible", { count: targets.length })}
          </span>
        </div>

        {(job.planned > 0 || running) && (
          <>
            <div className="row row--between small" style={{ marginBottom: ".3rem" }}>
              <span><b>{job.current}</b><span className="muted">/{job.planned}</span> <span className="muted">{t("aiagent.progressLabel")}</span></span>
              <span className="muted">
                {job.status === "completed" && job.endedAt && t("aiagent.completedAt", { time: new Date(job.endedAt).toLocaleTimeString() })}
                {job.status === "stopped" && job.endedAt && t("aiagent.stoppedAt", { time: new Date(job.endedAt).toLocaleTimeString() })}
                {running && job.startedAt && t("aiagent.estimatedEnd", { time: new Date(new Date(job.startedAt).getTime() + job.planned * 900).toLocaleTimeString() })}
              </span>
            </div>
            <div className="goal__bar">
              <div className="goal__fill" style={{ width: `${pct}%`, transition: "width .5s" }} />
            </div>
          </>
        )}
      </div>

      <div className="card">
        <div className="card__title">{t("aiagent.howItWorks")}</div>
        <ul className="bullets small">
          <li>{t("aiagent.bulkBullet1Before")} <b>{targets.length}</b> {t("aiagent.bulkBullet1After")}</li>
          <li>{t("aiagent.bulkBullet2")}</li>
          <li>{t("aiagent.bulkBullet3")}</li>
          <li>{t("aiagent.bulkBullet4")}</li>
        </ul>
      </div>
    </div>
  );
}
