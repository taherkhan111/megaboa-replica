import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGetNotifications, apiSaveNotifications } from "../../lib/settingsApi";
import type { NotificationPrefs } from "../../types";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, Toggle } from "./common";

/**
 * Settings → Notifications: per-event email/push toggles (real titles and
 * descriptions), the browser push card, and the notification email list
 * (up to 5 addresses).
 */

const EVENTS: { key: string; title: string; description: string }[] = [
  { key: "new_review", title: "New Review Notification", description: "Get notified the moment a new Google review comes in, so you can stay on top of customer feedback in real time." },
  { key: "daily_summary", title: "Daily Reviews Notification", description: "Receive a daily summary of your latest customer reviews to stay informed and respond promptly to new feedback." },
  { key: "private_feedback", title: "New Private Feedback Notification", description: "Stay updated whenever a customer sends private feedback, allowing you to address concerns before they go public." },
  { key: "plan_limit_warning", title: "Monthly Limit Almost Reached", description: "Get notified when you have used 80% of one of your monthly limits." },
  { key: "plan_limit_reached", title: "Monthly Limit Reached", description: "Get notified when one of your monthly limits is used up." },
  { key: "contact_form", title: "New contact from your website", description: "Someone left their details in the contact form on your website." },
  { key: "no_reviews_7_days", title: "No Reviews for 7 Days", description: "Get notified when no new review or feedback has arrived for 7 days." },
  { key: "no_reviews_14_days", title: "No Reviews for 14 Days", description: "Get notified when no new review or feedback has arrived for 14 days." },
  { key: "auto_share", title: "Automated Social Sharing", description: "Get notified when the AI agent automatically shares your best reviews across connected social channels to boost your online visibility." },
  { key: "auto_reply", title: "Automated Review Reply", description: "Be instantly alerted when the AI agent replies to a customer review on your behalf, ensuring consistent and timely engagement." },
  { key: "monthly_insights", title: "Monthly Sentiment Analysis", description: "Receive a monthly analysis of your reviews: overall sentiment, what your customers appreciate, what needs attention, and what to do next." },
  { key: "video_testimonials", title: "Video Testimonials Notification", description: "Stay updated whenever a customer records a video testimonial, so you can share it while it is fresh." },
  { key: "article_generation", title: "Article Generation Notification", description: "Get notified when the AI agent generates a new article based on your reviews." },
  { key: "article_publication", title: "Article Publication Notification", description: "Get notified when the AI agent publishes a new article based on your reviews." },
  { key: "google_token_expired", title: "Integration Connection Expired", description: "Get notified when one of your connected accounts - Google, Facebook, Instagram, TikTok or LinkedIn - has expired or is no longer valid, so you can reconnect it and keep everything working correctly." },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function NotificationsPage() {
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
      toast("Notification preferences saved");
    },
  });

  if (isLoading || !prefs) return <Spinner label="Loading notifications…" />;

  const dirty = JSON.stringify(prefs) !== JSON.stringify(data);

  function patch(next: Partial<NotificationPrefs>) {
    setPrefs({ ...prefs!, ...next });
  }

  function addEmail() {
    const email = newEmail.trim();
    if (!EMAIL_RE.test(email)) return toast("Enter an email address");
    if (prefs!.emails.includes(email)) return toast("That address is already listed");
    if (prefs!.emails.length >= 5) return toast("You can add up to 5 email addresses");
    patch({ emails: [...prefs!.emails, email] });
    setNewEmail("");
  }

  return (
    <div>
      <PageHead
        title="Notifications"
        description="Choose which events you get notified about, and where they are delivered."
        actions={
          <button
            className="btn btn--brand"
            disabled={!dirty || save.isPending}
            onClick={() => save.mutate(prefs)}
          >
            {save.isPending ? "Saving…" : "Save settings"}
          </button>
        }
      />

      {/* Browser push */}
      <div className="card">
        <div className="row row--between wrap" style={{ gap: "1rem" }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div className="card__title" style={{ margin: 0 }}>Browser Notifications</div>
            <p className="small muted" style={{ marginTop: ".3rem" }}>
              Get a notification on this device the moment something happens. Notifications are per device: turn
              them on again on your phone if you want them there too.
            </p>
            {pushOn && (
              <p className="small" style={{ marginTop: ".5rem", color: "var(--ds-warning)" }}>
                Your browser blocked notifications. You can allow them again from the site settings.
              </p>
            )}
          </div>
          <div className="row" style={{ gap: ".6rem" }}>
            <button
              className={`btn ${pushOn ? "btn--ghost" : "btn--brand"}`}
              onClick={() => {
                setPushOn(!pushOn);
                toast(pushOn ? "Notifications are off for this device" : "Notifications are on for this device");
              }}
            >
              {pushOn ? "Turn off" : "Notifications on this device"}
            </button>
            <button
              className="btn btn--ghost"
              onClick={() => toast("Test sent. If you don't see it, check that your browser is allowed to show notifications in your computer or phone settings.")}
            >
              Send a test
            </button>
          </div>
        </div>
      </div>

      {/* Event toggles */}
      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="card__title">Email Notifications</div>
        <p className="small muted" style={{ marginBottom: ".6rem" }}>
          Choose the email addresses where you want to receive notifications, up to 5. Use + to add another one.
        </p>

        {/* email list */}
        <div className="row wrap" style={{ gap: ".5rem", marginBottom: ".4rem" }}>
          {prefs.emails.map((email) => (
            <span key={email} className="badge badge--brand row" style={{ gap: ".4rem" }}>
              {email}
              <button
                aria-label={`Remove ${email}`}
                style={{ background: "none", border: "none", cursor: "pointer", color: "inherit", fontWeight: 700 }}
                onClick={() => patch({ emails: prefs.emails.filter((e) => e !== email) })}
              >
                ×
              </button>
            </span>
          ))}
          {prefs.emails.length === 0 && <span className="small muted">No notification emails yet.</span>}
        </div>
        <div className="row" style={{ gap: ".5rem", marginBottom: "1rem" }}>
          <input
            className="input"
            style={{ maxWidth: 320 }}
            placeholder="Enter an email address"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addEmail()}
          />
          <button className="btn btn--ghost" onClick={addEmail}>+ Add</button>
        </div>

        <div style={{ display: "grid", gap: ".2rem" }}>
          {EVENTS.map((event) => (
            <div key={event.key} style={{ borderTop: "1px solid var(--ds-main-border)", paddingTop: ".6rem" }}>
              <Toggle
                label={event.title}
                description={event.description}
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
