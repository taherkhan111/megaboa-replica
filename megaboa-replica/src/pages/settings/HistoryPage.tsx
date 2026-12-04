import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AI_FEATURES,
  HISTORY_STATUS_LABEL,
  apiGetHistory,
} from "../../lib/settingsApi";
import type { HistoryStatus, MessageHistoryEntry } from "../../types";
import { Spinner } from "../../components/ui";
import { Overlay } from "../ContactsPage";
import { PageHead, Tabs } from "./common";

/**
 * Settings → History: Messages and AI tabs with a filters sheet and a
 * per-row details dialog, mirroring the real history screens.
 */

type TabId = "messages" | "ai";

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

const CATEGORY_LABEL: Record<string, string> = {
  quick_request: "Quick Request",
  reminder: "Reminder",
  campaign: "Campaign",
  private_feedback: "Private Feedback",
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
  const [tab, setTab] = useState<TabId>("messages");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [detail, setDetail] = useState<MessageHistoryEntry | null>(null);
  const [aiDetail, setAiDetail] = useState<{ feature: string; date: string; tokens: number } | null>(null);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["settings", "history"],
    queryFn: apiGetHistory,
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

  if (isLoading || !data) return <Spinner label="Loading history…" />;

  return (
    <div>
      <PageHead
        title="History"
        description="Every review invitation and AI action recorded for this business."
        actions={
          <button className="btn btn--ghost" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? "Refreshing…" : "Refresh"}
          </button>
        }
      />

      <Tabs<TabId>
        tabs={[
          { id: "messages", label: "Messages" },
          { id: "ai", label: "AI" },
        ]}
        value={tab}
        onChange={setTab}
      />

      <div className="row" style={{ gap: ".6rem", marginBottom: ".9rem" }}>
        <button className="btn btn--ghost" onClick={() => setFiltersOpen(true)}>
          Filters{filtersActive ? " •" : ""}
        </button>
        {filtersActive && (
          <button className="btn btn--ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear filters
          </button>
        )}
      </div>

      {tab === "messages" && (
        <div className="card" style={{ padding: 0 }}>
          {filteredMessages.length === 0 ? (
            <p className="muted small" style={{ padding: "1.2rem" }}>
              {filtersActive
                ? "No review invitations match the selected filters. Please adjust your filter criteria and try again."
                : 'No review invitations are currently available. Use "Quick Request" in the "Reviews" section or the "Campaigns" feature if it\'s included in your plan, to start sending review requests to your clients.'}
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="ct__table">
                <thead>
                  <tr>
                    <th>Contact</th>
                    <th>Channel</th>
                    <th>Category</th>
                    <th>Sent on</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMessages.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <b>{m.contactName || "Unknown"}</b>
                        <span className="small muted" style={{ display: "block" }}>{m.contactMethod}</span>
                      </td>
                      <td>{m.channel}</td>
                      <td>{CATEGORY_LABEL[m.category] ?? m.category}</td>
                      <td className="small">{m.date}</td>
                      <td>
                        <span className={`badge ${STATUS_TONE[m.status]}`}>
                          {HISTORY_STATUS_LABEL[m.status] ?? m.status}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button className="btn btn--ghost btn--sm" onClick={() => setDetail(m)}>
                          View details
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
            <p className="muted small" style={{ padding: "1.2rem" }}>No AI usage is available yet.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="ct__table">
                <thead>
                  <tr>
                    <th>Feature</th>
                    <th>Date</th>
                    <th>AI tokens</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data.ai.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <b>{AI_FEATURES[row.feature]?.label ?? row.feature}</b>
                        <span className="small muted" style={{ display: "block" }}>
                          {AI_FEATURES[row.feature]?.desc ?? "—"}
                        </span>
                      </td>
                      <td className="small">{row.date}</td>
                      <td>{row.tokens.toLocaleString("en-US")}</td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() => setAiDetail({ feature: row.feature, date: row.date, tokens: row.tokens })}
                        >
                          View details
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

      {/* Filters sheet */}
      {filtersOpen && (
        <Overlay onClose={() => setFiltersOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Filters</h2>
          <p className="small muted">Refine your history using the filters below.</p>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", marginTop: ".8rem" }}>
            <div className="field">
              <label>Search by contact name</label>
              <input
                className="input"
                placeholder="Enter contact name"
                value={filters.contactName}
                onChange={(e) => setFilters({ ...filters, contactName: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Search by contact method</label>
              <input
                className="input"
                placeholder="Enter email (example@gmail.com) or phone (+10123456789)"
                value={filters.contactValue}
                onChange={(e) => setFilters({ ...filters, contactValue: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Filter by channel</label>
              <select
                className="select"
                value={filters.channel}
                onChange={(e) => setFilters({ ...filters, channel: e.target.value })}
              >
                <option value="">Select channel</option>
                <option>SMS</option>
                <option>Email</option>
                <option>WhatsApp</option>
              </select>
            </div>
            <div className="field">
              <label>Filter by category</label>
              <select
                className="select"
                value={filters.category}
                onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              >
                <option value="">All</option>
                <option value="quick_request">Quick Request</option>
                <option value="reminder">Reminder</option>
                <option value="campaign">Campaign</option>
                <option value="private_feedback">Private Feedback</option>
              </select>
            </div>
            <div className="field">
              <label>Start Date</label>
              <input
                className="input"
                type="date"
                value={filters.from}
                onChange={(e) => setFilters({ ...filters, from: e.target.value })}
              />
            </div>
            <div className="field">
              <label>End Date</label>
              <input
                className="input"
                type="date"
                value={filters.to}
                onChange={(e) => setFilters({ ...filters, to: e.target.value })}
              />
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setFilters(EMPTY_FILTERS)}>Clear</button>
            <button className="btn btn--brand" onClick={() => setFiltersOpen(false)}>Apply Filters</button>
          </div>
        </Overlay>
      )}

      {/* Message details dialog */}
      {detail && (
        <Overlay onClose={() => setDetail(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Messages Status</h2>
          <p className="small muted">
            View detailed information about the review invitation sent to {detail.contactName || "Unknown"} via{" "}
            {detail.channel}.
          </p>

          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>Message Content</label>
            <div
              className="small"
              style={{ background: "var(--ds-primary-5)", borderRadius: "var(--ds-corners)", padding: ".7rem" }}
            >
              {detail.message}
            </div>
          </div>

          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: ".5rem" }}>
            <div>
              <span className="small muted">Status</span>
              <div>
                <span className={`badge ${STATUS_TONE[detail.status]}`}>
                  {HISTORY_STATUS_LABEL[detail.status] ?? detail.status}
                </span>
              </div>
            </div>
            <div>
              <span className="small muted">Scheduled At</span>
              <div className="small">{detail.status === "scheduled" ? detail.date : "Information not available"}</div>
            </div>
            <div>
              <span className="small muted">Contact</span>
              <div className="small">{detail.contactMethod}</div>
            </div>
            <div>
              <span className="small muted">Category</span>
              <div className="small">{CATEGORY_LABEL[detail.category] ?? detail.category}</div>
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setDetail(null)}>Close</button>
          </div>
        </Overlay>
      )}

      {/* AI details dialog */}
      {aiDetail && (
        <Overlay onClose={() => setAiDetail(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>
            {AI_FEATURES[aiDetail.feature]?.label ?? aiDetail.feature}
          </h2>
          <div className="field">
            <label>What it does</label>
            <p className="small muted">{AI_FEATURES[aiDetail.feature]?.desc ?? "—"}</p>
          </div>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: ".5rem" }}>
            <div>
              <span className="small muted">Date</span>
              <div className="small">{aiDetail.date}</div>
            </div>
            <div>
              <span className="small muted" title="The AI tokens this action used from your monthly quota.">
                AI tokens
              </span>
              <div className="small"><b>{aiDetail.tokens.toLocaleString("en-US")}</b></div>
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setAiDetail(null)}>Close</button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
