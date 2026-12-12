import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetAuthEvents, apiLogoutAll } from "../../lib/coreApi";
import { apiGetHistory } from "../../lib/settingsApi";
import { useAuth } from "../../store/auth";
import type { AuthEvent, HistoryStatus, MessageHistoryEntry } from "../../types";
import { Spinner } from "../../components/ui";
import { Overlay } from "../ContactsPage";
import { PageHead, Tabs } from "./common";

/**
 * Settings → History: Messages, AI and Account activity (auth trail +
 * sign-out-everywhere) tabs with a filters sheet and a per-row details
 * dialog, mirroring the real history screens.
 */

type TabId = "messages" | "ai" | "security";

interface Filters {
  contactName: string;
  contactValue: string;
  channel: string;
  category: string;
  from: string;
  to: string;
}

const EMPTY_FILTERS: Filters = {
  contactName: "",
  contactValue: "",
  channel: "",
  category: "",
  from: "",
  to: "",
};

/** i18n keys for the message category display labels. */
const CATEGORY_LABEL: Record<string, string> = {
  quick_request: "setHistory.catQuickRequest",
  reminder: "setHistory.catReminder",
  campaign: "setHistory.catCampaign",
  private_feedback: "setHistory.catPrivateFeedback",
};

/** i18n keys for the message status display labels. */
const STATUS_KEY: Record<string, string> = {
  not_sent: "setHistory.statusNotSent",
  scheduled: "setHistory.statusScheduled",
  sent: "setHistory.statusSent",
  delivered: "setHistory.statusDelivered",
  sending_failed: "setHistory.statusSendingFailed",
  delivery_failed: "setHistory.statusDeliveryFailed",
  skipped: "setHistory.statusSkipped",
};

/** i18n keys mirroring the shared AI_FEATURES label/description copy. */
const FEATURE_KEY: Record<string, { label: string; desc: string }> = {
  review_insights: { label: "setHistory.featReviewInsightsLabel", desc: "setHistory.featReviewInsightsDesc" },
  ai_rank_analysis: { label: "setHistory.featAiRankLabel", desc: "setHistory.featAiRankDesc" },
  review_reply: { label: "setHistory.featReviewReplyLabel", desc: "setHistory.featReviewReplyDesc" },
  auto_review_reply: { label: "setHistory.featAutoReplyLabel", desc: "setHistory.featAutoReplyDesc" },
  feedback_reply: { label: "setHistory.featFeedbackReplyLabel", desc: "setHistory.featFeedbackReplyDesc" },
  review_suggestion: { label: "setHistory.featReviewSuggestionLabel", desc: "setHistory.featReviewSuggestionDesc" },
  share_caption: { label: "setHistory.featShareCaptionLabel", desc: "setHistory.featShareCaptionDesc" },
  geo_strategy: { label: "setHistory.featGeoStrategyLabel", desc: "setHistory.featGeoStrategyDesc" },
  geo_article: { label: "setHistory.featGeoArticleLabel", desc: "setHistory.featGeoArticleDesc" },
  geo_article_caption: { label: "setHistory.featGeoArticleCaptionLabel", desc: "setHistory.featGeoArticleCaptionDesc" },
  geo_article_cover: { label: "setHistory.featGeoArticleCoverLabel", desc: "setHistory.featGeoArticleCoverDesc" },
  ai_chat_message: { label: "setHistory.featChatMessageLabel", desc: "setHistory.featChatMessageDesc" },
  ai_chat_title: { label: "setHistory.featChatTitleLabel", desc: "setHistory.featChatTitleDesc" },
  ai_context_completion: { label: "setHistory.featContextCompletionLabel", desc: "setHistory.featContextCompletionDesc" },
};

/** i18n keys for the auth event action labels (Account activity tab). */
const ACTION_KEY: Record<AuthEvent["action"], string> = {
  login: "setHistory.actLogin",
  magic_link_requested: "setHistory.actMagicRequested",
  magic_link_login: "setHistory.actMagicLogin",
  logout: "setHistory.actLogout",
  logout_all: "setHistory.actLogoutAll",
};

const STATUS_TONE: Record<HistoryStatus, string> = {
  not_sent: "badge",
  scheduled: "badge--brand",
  sent: "badge--green",
  delivered: "badge--green",
  sending_failed: "badge--red",
  delivery_failed: "badge--red",
  skipped: "badge",
};

export default function HistoryPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<TabId>("messages");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [detail, setDetail] = useState<MessageHistoryEntry | null>(null);
  const [aiDetail, setAiDetail] = useState<{ feature: string; date: string; tokens: number } | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["settings", "history"],
    queryFn: apiGetHistory,
  });

  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ["settings", "auth-events"],
    queryFn: apiGetAuthEvents,
    enabled: tab === "security",
  });

  const filtersActive = JSON.stringify(filters) !== JSON.stringify(EMPTY_FILTERS);

  const filteredMessages = useMemo(() => {
    if (!data) return [];
    return data.messages.filter((m) => {
      if (filters.contactName && !m.contactName.toLowerCase().includes(filters.contactName.toLowerCase())) return false;
      if (filters.contactValue && !m.contactMethod.toLowerCase().includes(filters.contactValue.toLowerCase())) return false;
      if (filters.channel && m.channel !== filters.channel) return false;
      if (filters.category && m.category !== filters.category) return false;
      if (filters.from && m.date.slice(0, 10) < filters.from) return false;
      if (filters.to && m.date.slice(0, 10) > filters.to) return false;
      return true;
    });
  }, [data, filters]);

  /** Translated label + description for an AI feature id (raw id as fallback). */
  function featureCopy(id: string): { label: string; desc: string } {
    const f = FEATURE_KEY[id];
    return f ? { label: t(f.label), desc: t(f.desc) } : { label: id, desc: "—" };
  }

  if (isLoading || !data) return <Spinner label={t("setHistory.loading")} />;

  return (
    <div>
      <PageHead
        title={t("setHistory.title")}
        description={t("setHistory.desc")}
        actions={
          <button className="btn btn--ghost" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? t("setHistory.refreshing") : t("common.refresh")}
          </button>
        }
      />

      <Tabs<TabId>
        tabs={[
          { id: "messages", label: t("setHistory.tabMessages") },
          { id: "ai", label: t("setHistory.tabAi") },
          { id: "security", label: t("setHistory.tabSecurity") },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab !== "security" && (
        <div className="row" style={{ gap: ".6rem", marginBottom: ".9rem" }}>
          <button className="btn btn--ghost" onClick={() => setFiltersOpen(true)}>
            {t("setHistory.filters")}{filtersActive ? " •" : ""}
          </button>
          {filtersActive && (
            <button className="btn btn--ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
              {t("setHistory.clearFilters")}
            </button>
          )}
        </div>
      )}

      {tab === "messages" && (
        <div className="card" style={{ padding: 0 }}>
          {filteredMessages.length === 0 ? (
            <p className="muted small" style={{ padding: "1.2rem" }}>
              {filtersActive
                ? t("setHistory.emptyFiltered")
                : t("setHistory.emptyAll")}
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="ct__table">
                <thead>
                  <tr>
                    <th>{t("setHistory.thContact")}</th>
                    <th>{t("setHistory.thChannel")}</th>
                    <th>{t("setHistory.thCategory")}</th>
                    <th>{t("setHistory.thSentOn")}</th>
                    <th>{t("common.status")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMessages.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <b>{m.contactName || t("setHistory.unknown")}</b>
                        <span className="small muted" style={{ display: "block" }}>{m.contactMethod}</span>
                      </td>
                      <td>{m.channel}</td>
                      <td>{t(CATEGORY_LABEL[m.category] ?? m.category)}</td>
                      <td className="small">{m.date}</td>
                      <td>
                        <span className={`badge ${STATUS_TONE[m.status]}`}>
                          {t(STATUS_KEY[m.status] ?? m.status)}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button className="btn btn--ghost btn--sm" onClick={() => setDetail(m)}>
                          {t("setHistory.viewDetails")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "ai" && (
        <div className="card" style={{ padding: 0 }}>
          {data.ai.length === 0 ? (
            <p className="muted small" style={{ padding: "1.2rem" }}>{t("setHistory.aiEmpty")}</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="ct__table">
                <thead>
                  <tr>
                    <th>{t("setHistory.thFeature")}</th>
                    <th>{t("common.date")}</th>
                    <th>{t("setHistory.thAiTokens")}</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.ai.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <b>{featureCopy(row.feature).label}</b>
                        <span className="small muted" style={{ display: "block" }}>
                          {featureCopy(row.feature).desc}
                        </span>
                      </td>
                      <td className="small">{row.date}</td>
                      <td>{row.tokens.toLocaleString("en-US")}</td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() => setAiDetail({ feature: row.feature, date: row.date, tokens: row.tokens })}
                        >
                          {t("setHistory.viewDetails")}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "security" && (
        <div className="card" style={{ padding: 0 }}>
          <div className="row" style={{ justifyContent: "space-between", padding: "1rem 1.2rem", gap: ".8rem", flexWrap: "wrap" }}>
            <div>
              <b>{t("setHistory.secTitle")}</b>
              <p className="small muted" style={{ margin: ".2rem 0 0" }}>{t("setHistory.secDesc")}</p>
            </div>
            <button className="btn btn--ghost" onClick={() => setConfirmAll(true)}>
              {t("setHistory.signOutAll")}
            </button>
          </div>
          {eventsLoading || !events ? (
            <p className="muted small" style={{ padding: "0 1.2rem 1.2rem" }}>{t("setHistory.loading")}</p>
          ) : events.length === 0 ? (
            <p className="muted small" style={{ padding: "0 1.2rem 1.2rem" }}>{t("setHistory.secEmpty")}</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="ct__table">
                <thead>
                  <tr>
                    <th>{t("setHistory.thAction")}</th>
                    <th>{t("common.date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <b>{t(ACTION_KEY[e.action] ?? e.action)}</b>
                        {e.detail && (
                          <span className="small muted" style={{ display: "block" }}>{e.detail}</span>
                        )}
                      </td>
                      <td className="small">{e.at.slice(0, 16).replace("T", " ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Sign out everywhere — confirm dialog */}
      {confirmAll && (
        <Overlay onClose={() => setConfirmAll(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setHistory.signOutAllTitle")}</h2>
          <p className="small muted">{t("setHistory.signOutAllDesc")}</p>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setConfirmAll(false)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              onClick={async () => {
                try {
                  await apiLogoutAll();
                } finally {
                  setConfirmAll(false);
                  // Kills this session too — guards redirect to /login.
                  useAuth.getState().logout();
                }
              }}
            >
              {t("setHistory.signOutAllConfirm")}
            </button>
          </div>
        </Overlay>
      )}

      {/* Filters sheet */}
      {filtersOpen && (
        <Overlay onClose={() => setFiltersOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setHistory.filters")}</h2>
          <p className="small muted">{t("setHistory.filtersDesc")}</p>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", marginTop: ".8rem" }}>
            <div className="field">
              <label>{t("setHistory.fContactName")}</label>
              <input
                className="input"
                placeholder={t("setHistory.fContactNamePh")}
                value={filters.contactName}
                onChange={(e) => setFilters({ ...filters, contactName: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("setHistory.fContactMethod")}</label>
              <input
                className="input"
                placeholder={t("setHistory.fContactMethodPh")}
                value={filters.contactValue}
                onChange={(e) => setFilters({ ...filters, contactValue: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("setHistory.fChannel")}</label>
              <select
                className="select"
                value={filters.channel}
                onChange={(e) => setFilters({ ...filters, channel: e.target.value })}
              >
                <option value="">{t("setHistory.channelSelect")}</option>
                <option>SMS</option>
                <option>Email</option>
                <option>WhatsApp</option>
              </select>
            </div>
            <div className="field">
              <label>{t("setHistory.fCategory")}</label>
              <select
                className="select"
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              >
                <option value="">{t("setHistory.categoryAll")}</option>
                <option value="quick_request">{t("setHistory.catQuickRequest")}</option>
                <option value="reminder">{t("setHistory.catReminder")}</option>
                <option value="campaign">{t("setHistory.catCampaign")}</option>
                <option value="private_feedback">{t("setHistory.catPrivateFeedback")}</option>
              </select>
            </div>
            <div className="field">
              <label>{t("setHistory.fFrom")}</label>
              <input
                className="input"
                type="date"
                value={filters.from}
                onChange={(e) => setFilters({ ...filters, from: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("setHistory.fTo")}</label>
              <input
                className="input"
                type="date"
                value={filters.to}
                onChange={(e) => setFilters({ ...filters, to: e.target.value })}
              />
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setFilters(EMPTY_FILTERS)}>{t("setHistory.clear")}</button>
            <button className="btn btn--brand" onClick={() => setFiltersOpen(false)}>{t("setHistory.applyFilters")}</button>
          </div>
        </Overlay>
      )}

      {/* Message details dialog */}
      {detail && (
        <Overlay onClose={() => setDetail(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setHistory.msgStatusTitle")}</h2>
          <p className="small muted">
            {t("setHistory.msgDesc", { name: detail.contactName || t("setHistory.unknown"), channel: detail.channel })}
          </p>

          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>{t("setHistory.msgContent")}</label>
            <div
              className="small"
              style={{ background: "var(--ds-primary-5)", borderRadius: "var(--ds-corners)", padding: ".7rem" }}
            >
              {detail.message}
            </div>
          </div>

          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: ".5rem" }}>
            <div>
              <span className="small muted">{t("common.status")}</span>
              <div>
                <span className={`badge ${STATUS_TONE[detail.status]}`}>
                  {t(STATUS_KEY[detail.status] ?? detail.status)}
                </span>
              </div>
            </div>
            <div>
              <span className="small muted">{t("setHistory.scheduledAt")}</span>
              <div className="small">{detail.status === "scheduled" ? detail.date : t("setHistory.noInfo")}</div>
            </div>
            <div>
              <span className="small muted">{t("setHistory.thContact")}</span>
              <div className="small">{detail.contactMethod}</div>
            </div>
            <div>
              <span className="small muted">{t("setHistory.thCategory")}</span>
              <div className="small">{t(CATEGORY_LABEL[detail.category] ?? detail.category)}</div>
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setDetail(null)}>{t("common.close")}</button>
          </div>
        </Overlay>
      )}

      {/* AI details dialog */}
      {aiDetail && (
        <Overlay onClose={() => setAiDetail(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>
            {featureCopy(aiDetail.feature).label}
          </h2>
          <div className="field">
            <label>{t("setHistory.whatItDoes")}</label>
            <p className="small muted">{featureCopy(aiDetail.feature).desc}</p>
          </div>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: ".5rem" }}>
            <div>
              <span className="small muted">{t("common.date")}</span>
              <div className="small">{aiDetail.date}</div>
            </div>
            <div>
              <span className="small muted" title={t("setHistory.aiTokensTitle")}>
                {t("setHistory.thAiTokens")}
              </span>
              <div className="small"><b>{aiDetail.tokens.toLocaleString("en-US")}</b></div>
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setAiDetail(null)}>{t("common.close")}</button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
