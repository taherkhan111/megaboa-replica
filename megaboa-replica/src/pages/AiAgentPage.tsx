import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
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

const AI_NAME = "Megaboa AI";

const AGENTS: { id: AgentKey; title: string; emoji: string; description: string }[] = [
  {
    id: "seo",
    title: "SEO Agent",
    emoji: "💬",
    description: `${AI_NAME} automatically replies to your Google reviews, following the tone, length and language you've set. Each time you receive a new review, ${AI_NAME} generates a reply and publishes it for you.`,
  },
  {
    id: "social",
    title: "Social Agent",
    emoji: "📣",
    description: `${AI_NAME} automatically shares your best reviews on your preferred social media platforms. It selects positive reviews that highlight your business and generates the post caption following the tone, length and language you've set.`,
  },
  {
    id: "geo",
    title: "GEO Agent",
    emoji: "✍️",
    description: `${AI_NAME} automatically generate articles for your website based on the topics you've chosen, helping to improve your local SEO and attract more customers to your business.`,
  },
  {
    id: "campaigns",
    title: "Auto Campaigns",
    emoji: "🚀",
    description: `${AI_NAME} automatically sends review requests to your new contacts after a delay you choose, so reviews keep arriving without any manual work.`,
  },
];

type AgentKey = AgentId;

const TONES = [
  ["formal", "Formal", "Polite, respectful, and structured tone suitable for professional or serious contexts."],
  ["informal", "Informal", "Casual and conversational tone that feels natural and relaxed."],
  ["professional", "Professional", "Clear, competent, and business-like tone that conveys expertise."],
  ["friendly", "Friendly", "Warm and approachable tone that creates a positive connection."],
  ["empathetic", "Empathetic", "Understanding and caring tone that acknowledges the customer's feelings."],
  ["enthusiastic", "Enthusiastic", "Energetic and upbeat tone that highlights positivity."],
  ["neutral", "Neutral", "Balanced and objective tone used for clear, unbiased responses."],
  ["proactive", "Proactive", "Helpful tone that offers solutions and next steps to the customer."],
  ["grateful", "Grateful", "Appreciative tone that expresses genuine thanks for the feedback."],
  ["promotional", "Promotional", "Positive tone that subtly highlights your services or strengths."],
  ["reassuring", "Reassuring", "Calm and comforting tone that helps restore trust and confidence."],
  ["informative", "Informative", "Clear and helpful tone that provides useful details or explanations."],
] as const;

const LENGTHS = ["Short", "Normal", "Long"] as const;
const FREQUENCIES: [string, string][] = [
  ["1d", "Once a day"], ["3d", "Every 3 days"], ["7d", "Once a week"],
  ["14d", "Every 2 weeks"], ["1m", "Once a month"],
];
const LANGUAGES = ["English", "Spanish", "French", "German", "Italian", "Portuguese"];
const IMAGE_STYLES = ["Photorealistic", "Cartoon", "3D", "Pixel Art", "From library"] as const;
const PLATFORMS = ["Facebook", "Instagram", "Google"];
const CHANNELS = ["SMS", "Email", "WhatsApp", "Telegram"] as const;

type TabId = "setup" | "feed" | "bulk" | "topics" | "publish" | "library";

function tabsFor(agent: AgentKey): TabId[] {
  if (agent === "seo") return ["setup", "feed", "bulk"];
  if (agent === "social") return ["setup", "feed"];
  if (agent === "campaigns") return ["setup"];
  return ["topics", "setup", "publish", "feed", "library"];
}

const TAB_META: Record<TabId, { title: string; description: string }> = {
  setup: { title: "Setup", description: "Setup your AI agents" },
  feed: { title: "Feed", description: "View and manage your AI activities" },
  bulk: { title: "Bulk Reply", description: "Reply to past reviews with AI-generated responses" },
  topics: { title: "Topics", description: "Manage the topics GEO Agent uses to generate content" },
  publish: { title: "Publish", description: "Configure your own domain and display your blog articles directly on your website" },
  library: { title: "Library", description: "Upload your own photos and let the agent use them as article covers" },
};

const AGENT_IDS: AgentKey[] = ["seo", "social", "geo", "campaigns"];

export default function AiAgentPage() {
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
      toast(`${AGENTS.find((a) => a.id === agent)?.title ?? "AI Agent"} updated successfully`);
    },
  });

  if (isLoading || !settings) return <Spinner label="Loading AI agents…" />;

  const tabs = tabsFor(agent);

  return (
    <div>
      <div style={{ marginBottom: "1rem" }}>
        <h1 style={{ fontSize: 26 }}>AI Agent</h1>
        <p className="muted">Always-on automations — replies, social shares and articles written for you.</p>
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
                <span className={`badge ${on ? "badge--green" : ""}`}>{on ? "Enabled" : "Disabled"}</span>
              </div>
              <div className="card__title" style={{ marginTop: ".4rem" }}>{a.title}</div>
              <p className="small muted" style={{ margin: 0 }}>{a.description}</p>
            </button>
          );
        })}
      </div>

      {/* tabs */}
      <div className="tabs" style={{ marginTop: 0 }}>
        {tabs.map((t) => (
          <button key={t} className={`tabs__tab ${tab === t ? "is-active" : ""}`} onClick={() => setTab(t)}>
            {TAB_META[t].title}
          </button>
        ))}
      </div>
      <p className="small muted" style={{ margin: ".55rem 0 0" }}>{TAB_META[tab].description}</p>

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
  const [draft, setDraft] = useState<AgentSettings>(settings);
  const [keyword, setKeyword] = useState("");
  useEffect(() => setDraft(settings), [settings]);

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);
  const patch = (part: Partial<AgentSettings>) => setDraft({ ...draft, ...part });
  const toneDesc = TONES.find((t) => t[0] === (agent === "seo" ? draft.seo.tone : agent === "social" ? draft.social.tone : draft.geo.tone))?.[2];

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
          <div className="card__title">Review request automation</div>
          <div className="ct__form">
            <Toggle label="Enable Auto Campaigns" description={`Turn on ${AI_NAME} to automatically send review requests to new contacts`}
              checked={s.enabled} onChange={(v) => patch({ campaigns: { ...s, enabled: v } })} />

            <div className="field">
              <label>Select channels</label>
              <div className="row wrap" style={{ gap: ".5rem" }}>
                {CHANNELS.map((c) => (
                  <label key={c} className="row small" style={{ gap: ".4rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={channels.includes(c)}
                      onChange={(e) => patch({
                        campaigns: { ...s, channels: e.target.checked ? [...channels, c] : channels.filter((x) => x !== c) },
                      })} />
                    {c}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid--2">
              <Field label="Select contact list">
                <Select value={listId} onChange={(v) => patch({ campaigns: { ...s, listId: v } })}
                  options={<>
                    <option value="">All contacts</option>
                    <option value="new">New customers</option>
                    <option value="vip">VIP customers</option>
                  </>} />
              </Field>
              <Field label="Select template">
                <Select value={s.templateId} onChange={(v) => patch({ campaigns: { ...s, templateId: v } })}
                  options={<>
                    <option value="">Quick Request (default)</option>
                    <option value="t1">How was your visit?</option>
                    <option value="t2">We'd love your feedback</option>
                    <option value="t3">Share your experience</option>
                  </>} />
              </Field>
              <Field label="Trigger">
                <Select value={s.trigger} onChange={(v) => patch({ campaigns: { ...s, trigger: v as typeof s.trigger } })}
                  options={<>
                    <option value="added_date">Date the contact was added</option>
                    <option value="service_date">Date of service</option>
                  </>} />
              </Field>
              <Field label="Send after">
                <div className="row" style={{ gap: ".4rem" }}>
                  <input className="input" type="number" min={1} style={{ flex: 1 }} value={s.delayAmount}
                    onChange={(e) => patch({ campaigns: { ...s, delayAmount: Math.max(1, Number(e.target.value) || 1) } })} />
                  <Select value={s.delayUnit} onChange={(v) => patch({ campaigns: { ...s, delayUnit: v as typeof s.delayUnit } })}
                    options={["minutes", "hours", "days"].map((u) => <option key={u} value={u}>{u}</option>)} />
                </div>
              </Field>
            </div>
            <p className="small" style={{ margin: "-.4rem 0 0", color: tooShort ? "var(--ds-main-red)" : undefined }}>
              {tooShort
                ? "The delay must be at least 15 minutes so contacts aren't spammed."
                : `Each new contact receives the request ${s.delayAmount} ${s.delayUnit} after the ${s.trigger === "added_date" ? "contact was added" : "service date"}.`}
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
          <div className="card__title">Reply automation</div>
          <div className="ct__form">
            <Toggle label="Enable SEO Agent" description={`Turn on ${AI_NAME} to enable automatic AI-generated replies to your Google reviews`}
              checked={s.enabled} onChange={(v) => patch({ seo: { ...s, enabled: v } })} />
            <Toggle label="Override manual settings" description="Apply these settings whenever you generate manual AI replies"
              checked={s.overrideManual} onChange={(v) => patch({ seo: { ...s, overrideManual: v } })} />

            <div className="grid grid--2">
              <Field label="Select reply tone">
                <Select value={s.tone} onChange={(v) => patch({ seo: { ...s, tone: v } })}
                  options={TONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)} />
              </Field>
              <Field label="Select reply length">
                <Select value={s.length} onChange={(v) => patch({ seo: { ...s, length: v as typeof s.length } })}
                  options={LENGTHS.map((l) => <option key={l}>{l}</option>)} />
              </Field>
              <Field label="Select reply language">
                <Select value={s.language} onChange={(v) => patch({ seo: { ...s, language: v } })}
                  options={LANGUAGES.map((l) => <option key={l}>{l}</option>)} />
              </Field>
              <Field label="Select rating threshold">
                <Select value={String(s.ratingThreshold)} onChange={(v) => patch({ seo: { ...s, ratingThreshold: Number(v) } })}
                  options={[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}★ and up</option>)} />
              </Field>
            </div>
            <p className="small muted" style={{ margin: "-.4rem 0 0" }}>
              {toneDesc} Only reviews with a rating of {s.ratingThreshold} stars or higher will receive a reply.
            </p>

            <div className="field">
              <label>Keywords</label>
              <div className="row wrap" style={{ gap: ".4rem", marginBottom: ".4rem" }}>
                {s.keywords.map((k) => (
                  <span key={k} className="badge badge--brand" style={{ cursor: "pointer" }}
                    onClick={() => patch({ seo: { ...s, keywords: s.keywords.filter((x) => x !== k) } })}>
                    {k} ✕
                  </span>
                ))}
                {s.keywords.length === 0 && <span className="small muted">No keywords yet — add words the agent should mention.</span>}
              </div>
              <div className="row" style={{ gap: ".4rem" }}>
                <input className="input" style={{ flex: 1 }} value={keyword} placeholder="Add keyword"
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
                  Add
                </button>
              </div>
            </div>

            <Field label="Additional instructions">
              <textarea className="textarea" rows={3} maxLength={500} value={s.notes}
                placeholder="Enter additional instructions…"
                onChange={(e) => patch({ seo: { ...s, notes: e.target.value } })} />
              <span className="small muted">{s.notes.length}/500 — max 500 characters.</span>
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
          <div className="card__title">Share automation</div>
          <div className="ct__form">
            <Toggle label="Enable Social Agent" description={`Turn on ${AI_NAME} to enable automatic sharing of your reviews on social media`}
              checked={s.enabled} onChange={(v) => patch({ social: { ...s, enabled: v } })} />
            <Toggle label="Override manual settings" description="Apply these settings whenever you generate AI caption for a manual share"
              checked={s.overrideManual} onChange={(v) => patch({ social: { ...s, overrideManual: v } })} />

            <div className="field">
              <label>Select platforms</label>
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
              <Field label="Select post type">
                <Select value={s.postType} onChange={(v) => patch({ social: { ...s, postType: v as typeof s.postType } })}
                  options={["Post", "Story", "Both"].map((l) => <option key={l}>{l}</option>)} />
              </Field>
              <Field label="Select caption tone">
                <Select value={s.tone} onChange={(v) => patch({ social: { ...s, tone: v } })}
                  options={TONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)} />
              </Field>
              <Field label="Select caption length">
                <Select value={s.length} onChange={(v) => patch({ social: { ...s, length: v as typeof s.length } })}
                  options={LENGTHS.map((l) => <option key={l}>{l}</option>)} />
              </Field>
              <Field label="Select share frequency">
                <Select value={s.frequency} onChange={(v) => patch({ social: { ...s, frequency: v } })}
                  options={FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)} />
              </Field>
              <Field label="Select caption language">
                <Select value={s.language} onChange={(v) => patch({ social: { ...s, language: v } })}
                  options={LANGUAGES.map((l) => <option key={l}>{l}</option>)} />
              </Field>
              <Field label="Select rating threshold">
                <Select value={String(s.ratingThreshold)} onChange={(v) => patch({ social: { ...s, ratingThreshold: Number(v) } })}
                  options={[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}★ and up</option>)} />
              </Field>
            </div>
            <p className="small muted" style={{ margin: "-.4rem 0 0" }}>
              Only reviews with a rating of {s.ratingThreshold} stars or higher will be shared. With <b>Both</b>, the same review
              goes out twice: once as a post and once as a story (stories only on Facebook and Instagram).
            </p>

            <Field label="Additional instructions">
              <textarea className="textarea" rows={3} maxLength={500} value={s.notes}
                placeholder="Enter additional instructions…"
                onChange={(e) => patch({ social: { ...s, notes: e.target.value } })} />
              <span className="small muted">{s.notes.length}/500 — max 500 characters.</span>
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
        <div className="card__title">Article automation</div>
        <div className="ct__form">
          <Toggle label="Enable GEO Agent" description={`Turn on ${AI_NAME} to enable automatic generation of articles based on your reviews`}
            checked={s.enabled} onChange={(v) => patch({ geo: { ...s, enabled: v } })} />
          <Toggle label="Auto-approve generated articles" description="Automatically approve the generated articles so they get published without manual intervention"
            checked={s.autoApprove} onChange={(v) => patch({ geo: { ...s, autoApprove: v } })} />
          <Toggle label="Share on social media" description="Automatically share the generated articles on social media"
            checked={s.shareOnSocial} onChange={(v) => patch({ geo: { ...s, shareOnSocial: v } })} />
          {s.shareOnSocial && (
            <div className="field">
              <label>Select platforms</label>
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
            <Field label="Select article tone">
              <Select value={s.tone} onChange={(v) => patch({ geo: { ...s, tone: v } })}
                options={TONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)} />
            </Field>
            <Field label="Select article length">
              <Select value={s.length} onChange={(v) => patch({ geo: { ...s, length: v as typeof s.length } })}
                options={LENGTHS.map((l) => <option key={l}>{l}</option>)} />
            </Field>
            <Field label="Select article language">
              <Select value={s.language} onChange={(v) => patch({ geo: { ...s, language: v } })}
                options={LANGUAGES.map((l) => <option key={l}>{l}</option>)} />
            </Field>
            <Field label="Select generation frequency">
              <Select value={s.frequency} onChange={(v) => patch({ geo: { ...s, frequency: v } })}
                options={FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)} />
            </Field>
            <Field label="Select rating threshold">
              <Select value={String(s.ratingThreshold)} onChange={(v) => patch({ geo: { ...s, ratingThreshold: Number(v) } })}
                options={[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}★ and up</option>)} />
            </Field>
            <Field label="Select image generation style">
              <Select value={s.imageStyle} onChange={(v) => patch({ geo: { ...s, imageStyle: v as typeof s.imageStyle } })}
                options={IMAGE_STYLES.map((l) => <option key={l}>{l}</option>)} />
            </Field>
          </div>
          <p className="small muted" style={{ margin: "-.4rem 0 0" }}>
            Only reviews that meet or exceed your selected star threshold will be used to generate articles.
          </p>

          <Toggle label="Do not generate a cover image" description="Enable this option if you don't want to generate a cover image for your article"
            checked={s.noCover} onChange={(v) => patch({ geo: { ...s, noCover: v } })} />

          <Field label="Additional instructions">
            <textarea className="textarea" rows={3} maxLength={500} value={s.notes}
              placeholder="Enter additional notes…"
              onChange={(e) => patch({ geo: { ...s, notes: e.target.value } })} />
            <span className="small muted">{s.notes.length}/500 — max 500 characters.</span>
          </Field>
        </div>
      </div>
      <SaveBar dirty={dirty} saving={saving} onSave={() => onSave(draft)} />
    </div>
  );
}

function SaveBar({ dirty, saving, disabled, onSave }: { dirty: boolean; saving: boolean; disabled?: boolean; onSave: () => void }) {
  return (
    <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
      {dirty && <span className="small muted">Unsaved changes</span>}
      <button className="btn btn--brand" disabled={!dirty || saving || disabled} onClick={onSave}>
        {saving ? "Saving…" : "Save settings"}
      </button>
    </div>
  );
}

/* ---------------- Bulk Reply ---------------- */

const STATUS_LABEL: Record<BulkReplyJob["status"], string> = {
  stopped: "Stopped",
  pending: "Processing request…",
  inProgress: "In Progress...",
  completed: "Completed",
  failed: "Failed",
  completedWithErrors: "Completed with errors",
};

function BulkReplyTab({ settings, reviews }: { settings: AgentSettings; reviews: Review[] }) {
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
    onSuccess: (next) => { setJob(next); toast("Reply to past reviews process is now in progress"); },
    onError: (e) => toast(e.message === "disabled"
      ? "Please enable and save a configuration for the SEO Agent to start the bulk reply process."
      : "Unable to initiate the bulk reply process at this time"),
  });

  const stopMutation = useMutation({
    mutationFn: (j: BulkReplyJob) => apiStopBulkReply(j),
    onSuccess: (next) => { setJob(next); toast("Reply to past reviews process has been stopped"); },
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

  if (isLoading || !job) return <Spinner label="Loading bulk reply…" />;

  const running = job.status === "inProgress" || job.status === "pending";
  const pct = job.planned > 0 ? Math.round((job.current / job.planned) * 100) : 0;

  return (
    <div className="grid" style={{ marginTop: "1rem" }}>
      <div className="card">
        <div className="row row--between wrap" style={{ gap: ".6rem" }}>
          <div className="card__title" style={{ margin: 0 }}>Reply to past reviews</div>
          <span className={`badge ${job.status === "completed" ? "badge--green" : running ? "badge--blue" : job.status === "failed" ? "badge--red" : ""}`}>
            {STATUS_LABEL[job.status]}
          </span>
        </div>
        <p className="small muted" style={{ margin: ".5rem 0 .8rem" }}>
          Requires the SEO Agent to be enabled. {AI_NAME} will automatically reply to all past reviews without a response.
          Disabling the SEO Agent will stop the process. {AI_NAME} replies to a <strong>maximum of 5 reviews</strong> per day
          to comply with Google's safe rate limits. You can monitor progress below.
        </p>

        <div className="row wrap" style={{ gap: ".5rem", marginBottom: ".8rem" }}>
          {job.status === "inProgress" || job.status === "pending" ? (
            <button className="btn btn--danger" onClick={() => stopMutation.mutate(job)} disabled={stopMutation.isPending}>
              Stop
            </button>
          ) : (
            <button className="btn btn--brand" onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
              {job.status === "completed" ? "Restart" : "Start"}
            </button>
          )}
          {job.status !== "stopped" && job.current === 0 && (
            <button className="btn btn--ghost" onClick={() => resetMutation.mutate()}>Reset</button>
          )}
          <span className="small muted" style={{ alignSelf: "center" }}>
            {targets.length} unreplied Google review{targets.length === 1 ? "" : "s"} eligible
          </span>
        </div>

        {(job.planned > 0 || running) && (
          <>
            <div className="row row--between small" style={{ marginBottom: ".3rem" }}>
              <span><b>{job.current}</b><span className="muted">/{job.planned}</span> <span className="muted">Progress</span></span>
              <span className="muted">
                {job.status === "completed" && job.endedAt && `completed at ${new Date(job.endedAt).toLocaleTimeString()}`}
                {job.status === "stopped" && job.endedAt && `stopped at ${new Date(job.endedAt).toLocaleTimeString()}`}
                {running && job.startedAt && `estimated end ${new Date(new Date(job.startedAt).getTime() + job.planned * 900).toLocaleTimeString()}`}
              </span>
            </div>
            <div className="goal__bar">
              <div className="goal__fill" style={{ width: `${pct}%`, transition: "width .5s" }} />
            </div>
          </>
        )}
      </div>

      <div className="card">
        <div className="card__title">How it works</div>
        <ul className="bullets small">
          <li>Only Google reviews without a reply are picked up — currently <b>{targets.length}</b> eligible.</li>
          <li>Replies follow your Setup tab: tone, length, language and rating threshold.</li>
          <li>Capped at 5 replies per day to respect Google's rate limits.</li>
          <li>Every generated reply appears in the Feed tab as an activity.</li>
        </ul>
      </div>
    </div>
  );
}
