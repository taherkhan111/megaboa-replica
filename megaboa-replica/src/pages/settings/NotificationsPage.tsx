import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetNotifications, apiSaveNotifications } from "../../lib/settingsApi";
import type { NotificationPrefs } from "../../types";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, Toggle } from "./common";

/**
 * Settings → Notifications: per-event email/push toggles (real titles and
 * descriptions), the browser push card, and the notification email list
 * (up to 5 addresses).
 */

const EVENTS: { key: string; titleKey: string; descKey: string }[] = [
  { key: "new_review", titleKey: "setNotifications.newReviewTitle", descKey: "setNotifications.newReviewDesc" },
  { key: "daily_summary", titleKey: "setNotifications.dailySummaryTitle", descKey: "setNotifications.dailySummaryDesc" },
  { key: "private_feedback", titleKey: "setNotifications.privateFeedbackTitle", descKey: "setNotifications.privateFeedbackDesc" },
  { key: "plan_limit_warning", titleKey: "setNotifications.planLimitWarningTitle", descKey: "setNotifications.planLimitWarningDesc" },
  { key: "plan_limit_reached", titleKey: "setNotifications.planLimitReachedTitle", descKey: "setNotifications.planLimitReachedDesc" },
  { key: "contact_form", titleKey: "setNotifications.contactFormTitle", descKey: "setNotifications.contactFormDesc" },
  { key: "no_reviews_7_days", titleKey: "setNotifications.noReviews7Title", descKey: "setNotifications.noReviews7Desc" },
  { key: "no_reviews_14_days", titleKey: "setNotifications.noReviews14Title", descKey: "setNotifications.noReviews14Desc" },
  { key: "auto_share", titleKey: "setNotifications.autoShareTitle", descKey: "setNotifications.autoShareDesc" },
  { key: "auto_reply", titleKey: "setNotifications.autoReplyTitle", descKey: "setNotifications.autoReplyDesc" },
  { key: "monthly_insights", titleKey: "setNotifications.monthlyInsightsTitle", descKey: "setNotifications.monthlyInsightsDesc" },
  { key: "video_testimonials", titleKey: "setNotifications.videoTestimonialsTitle", descKey: "setNotifications.videoTestimonialsDesc" },
  { key: "article_generation", titleKey: "setNotifications.articleGenerationTitle", descKey: "setNotifications.articleGenerationDesc" },
  { key: "article_publication", titleKey: "setNotifications.articlePublicationTitle", descKey: "setNotifications.articlePublicationDesc" },
  { key: "google_token_expired", titleKey: "setNotifications.googleTokenExpiredTitle", descKey: "setNotifications.googleTokenExpiredDesc" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NotificationsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["settings", "notifications"],
    queryFn: apiGetNotifications,
  });

  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [newEmail, setNewEmail] = useState("");
  const [pushOn, setPushOn] = useState(false);

  useEffect(() => {
    if (data) setPrefs(data);
  }, [data]);

  const save = useMutation({
    mutationFn: apiSaveNotifications,
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "notifications"], next);
      setPrefs(next);
      toast(t("setNotifications.saved"));
    },
  });

  if (isLoading || !prefs) return <Spinner label={t("setNotifications.loading")} />;

  const dirty = JSON.stringify(prefs) !== JSON.stringify(data);

  function patch(next: Partial<NotificationPrefs>) {
    setPrefs({ ...prefs!, ...next });
  }

  function addEmail() {
    const email = newEmail.trim();
    if (!EMAIL_RE.test(email)) return toast(t("setNotifications.errEmail"));
    if (prefs!.emails.includes(email)) return toast(t("setNotifications.emailListed"));
    if (prefs!.emails.length >= 5) return toast(t("setNotifications.emailLimit"));
    patch({ emails: [...prefs!.emails, email] });
    setNewEmail("");
  }

  return (
    <div>
      <PageHead
        title={t("setNotifications.title")}
        description={t("setNotifications.desc")}
        actions={
          <button
            className="btn btn--brand"
            disabled={!dirty || save.isPending}
            onClick={() => save.mutate(prefs)}
          >
            {save.isPending ? t("common.saving") : t("common.saveSettings")}
          </button>
        }
      />

      {/* Browser push */}
      <div className="card">
        <div className="row row--between wrap" style={{ gap: "1rem" }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div className="card__title" style={{ margin: 0 }}>{t("setNotifications.pushTitle")}</div>
            <p className="small muted" style={{ marginTop: ".3rem" }}>
              {t("setNotifications.pushDesc")}
            </p>
            {pushOn && (
              <p className="small" style={{ marginTop: ".5rem", color: "var(--ds-warning)" }}>
                {t("setNotifications.pushBlocked")}
              </p>
            )}
          </div>
          <div className="row" style={{ gap: ".6rem" }}>
            <button
              className={`btn ${pushOn ? "btn--ghost" : "btn--brand"}`}
              onClick={() => {
                setPushOn(!pushOn);
                toast(pushOn ? t("setNotifications.pushOffToast") : t("setNotifications.pushOnToast"));
              }}
            >
              {pushOn ? t("setNotifications.turnOff") : t("setNotifications.pushOnLabel")}
            </button>
            <button
              className="btn btn--ghost"
              onClick={() => toast(t("setNotifications.testToast"))}
            >
              {t("setNotifications.sendTest")}
            </button>
          </div>
        </div>
      </div>

      {/* Event toggles */}
      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="card__title">{t("setNotifications.emailTitle")}</div>
        <p className="small muted" style={{ marginBottom: ".6rem" }}>
          {t("setNotifications.emailDesc")}
        </p>

        {/* email list */}
        <div className="row wrap" style={{ gap: ".5rem", marginBottom: ".4rem" }}>
          {prefs.emails.map((email) => (
            <span key={email} className="badge badge--brand row" style={{ gap: ".4rem" }}>
              {email}
              <button
                aria-label={t("setNotifications.removeEmail", { email })}
                style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontWeight: 700 }}
                onClick={() => patch({ emails: prefs.emails.filter((e) => e !== email) })}
              >
                ×
              </button>
            </span>
          ))}
          {prefs.emails.length === 0 && <span className="small muted">{t("setNotifications.noEmails")}</span>}
        </div>
        <div className="row" style={{ gap: ".5rem", marginBottom: "1rem" }}>
          <input
            className="input"
            style={{ maxWidth: 320 }}
            placeholder={t("setNotifications.emailPlaceholder")}
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addEmail()}
          />
          <button className="btn btn--ghost" onClick={addEmail}>+ {t("common.add")}</button>
        </div>

        <div style={{ display: "grid", gap: ".2rem" }}>
          {EVENTS.map((event) => (
            <div key={event.key} style={{ borderTop: "1px solid var(--ds-main-border)", paddingTop: ".6rem" }}>
              <Toggle
                label={t(event.titleKey)}
                description={t(event.descKey)}
                checked={Boolean(prefs.events[event.key])}
                onChange={(v) => patch({ events: { ...prefs.events, [event.key]: v } })}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
