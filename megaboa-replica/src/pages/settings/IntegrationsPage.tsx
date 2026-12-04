import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGetIntegrations, apiSaveIntegrations } from "../../lib/settingsApi";
import type { IntegrationState, SmtpConfig, TwilioConfig } from "../../types";
import { Overlay } from "../ContactsPage";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, Tabs } from "./common";

/**
 * Settings → Integrations: Review Sites / Social Media / Text Channels
 * tabs. WhatsApp, SMTP and Twilio use the real connect/disconnect dialog
 * copy; review-site and social cards connect/disconnect inline.
 */

type TabId = "reviewSites" | "socialMedia" | "textChannels";

const REVIEW_SITES: { key: string; name: string }[] = [
  { key: "google", name: "Google" },
  { key: "yelp", name: "Yelp" },
  { key: "tripadvisor", name: "Tripadvisor" },
  { key: "trustpilot", name: "Trustpilot" },
  { key: "booking", name: "Booking" },
  { key: "airbnb", name: "Airbnb" },
];

const SOCIAL_SITES: { key: string; name: string }[] = [
  { key: "facebook", name: "Facebook" },
  { key: "instagram", name: "Instagram" },
  { key: "tiktok", name: "TikTok" },
  { key: "linkedin", name: "LinkedIn" },
];

const EMPTY_SMTP: SmtpConfig = { host: "", port: "587", username: "", fromAddress: "" };
const EMPTY_TWILIO: TwilioConfig = { accountSid: "", phoneNumber: "", messagingServiceSid: "" };

export default function IntegrationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<TabId>("reviewSites");
  const { data, isLoading } = useQuery({
    queryKey: ["settings", "integrations"],
    queryFn: apiGetIntegrations,
  });

  const [whatsAppOpen, setWhatsAppOpen] = useState(false);
  const [whatsAppDisconnect, setWhatsAppDisconnect] = useState(false);
  const [whatsAppChecked, setWhatsAppChecked] = useState(false);

  const [smtpOpen, setSmtpOpen] = useState(false);
  const [smtpForm, setSmtpForm] = useState<SmtpConfig>(EMPTY_SMTP);
  const [smtpDisconnect, setSmtpDisconnect] = useState(false);
  const [smtpChecked, setSmtpChecked] = useState(false);

  const [twilioOpen, setTwilioOpen] = useState(false);
  const [twilioForm, setTwilioForm] = useState<TwilioConfig>(EMPTY_TWILIO);
  const [twilioDisconnect, setTwilioDisconnect] = useState(false);
  const [twilioChecked, setTwilioChecked] = useState(false);

  const [connectTarget, setConnectTarget] = useState<{ bucket: "reviewSites" | "social"; key: string; name: string } | null>(null);
  const [connectUrl, setConnectUrl] = useState("");
  const [disconnectTarget, setDisconnectTarget] = useState<{ bucket: "reviewSites" | "social"; key: string; name: string } | null>(null);
  const [disconnectChecked, setDisconnectChecked] = useState(false);

  useEffect(() => {
    if (data) {
      setSmtpForm(data.smtp ?? EMPTY_SMTP);
      setTwilioForm(data.twilio ?? EMPTY_TWILIO);
    }
  }, [data]);

  const save = useMutation({
    mutationFn: apiSaveIntegrations,
    onSuccess: (next) => queryClient.setQueryData(["settings", "integrations"], next),
  });

  if (isLoading || !data) return <Spinner label="Loading integrations…" />;

  function patchState(updater: (s: IntegrationState) => IntegrationState) {
    save.mutate(updater(data!));
  }

  function renderCard(
    bucket: "reviewSites" | "social",
    item: { key: string; name: string },
  ) {
    const record = data![bucket][item.key];
    const connected = Boolean(record?.connected);
    return (
      <div
        key={item.key}
        className="row row--between"
        style={{ borderTop: "1px solid var(--ds-main-border)", padding: ".65rem 0" }}
      >
        <div>
          <b className="small">{item.name}</b>
          {connected && record?.account && (
            <span className="small muted" style={{ display: "block" }}>{record.account}</span>
          )}
        </div>
        {connected ? (
          <button
            className="btn btn--ghost btn--sm"
            style={{ color: "var(--ds-danger)" }}
            onClick={() => {
              setDisconnectTarget({ bucket, key: item.key, name: item.name });
              setDisconnectChecked(false);
            }}
          >
            Disconnect
          </button>
        ) : (
          <button
            className="btn btn--brand btn--sm"
            onClick={() => {
              setConnectTarget({ bucket, key: item.key, name: item.name });
              setConnectUrl("");
            }}
          >
            Connect
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <PageHead title="Integrations" description="Connect the review sites, social channels and text channels your business uses." />

      <Tabs<TabId>
        tabs={[
          { id: "reviewSites", label: "Review Sites" },
          { id: "socialMedia", label: "Social Media" },
          { id: "textChannels", label: "Text Channels" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "reviewSites" && (
        <div className="card">
          <div className="card__title">Review Sites</div>
          {REVIEW_SITES.map((site) => renderCard("reviewSites", site))}
          <p className="small muted" style={{ marginTop: ".7rem" }}>
            Once an integration URL has been entered and saved, the most recent 10 reviews will be imported, and
            all future reviews will be captured automatically. It may take between 10 minutes and up to 1 hour for
            reviews to appear on the platform.
          </p>
        </div>
      )}

      {tab === "socialMedia" && (
        <div className="card">
          <div className="card__title">Social Media</div>
          {SOCIAL_SITES.map((site) => renderCard("social", site))}
          <p className="small muted" style={{ marginTop: ".7rem" }}>
            Connected social channels let the Social Agent share your best reviews automatically.
          </p>
        </div>
      )}

      {tab === "textChannels" && (
        <div style={{ display: "grid", gap: "1rem" }}>
          {/* WhatsApp */}
          <div className="card">
            <div className="row row--between wrap" style={{ gap: "1rem" }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div className="card__title" style={{ margin: 0 }}>WhatsApp</div>
                <p className="small muted" style={{ marginTop: ".3rem" }}>
                  {data.whatsapp?.connected
                    ? `Connected · ${data.whatsapp.account ?? ""}`
                    : "Send review requests over WhatsApp by connecting your WhatsApp Business number."}
                </p>
              </div>
              {data.whatsapp?.connected ? (
                <button
                  className="btn btn--ghost"
                  style={{ color: "var(--ds-danger)" }}
                  onClick={() => {
                    setWhatsAppDisconnect(true);
                    setWhatsAppChecked(false);
                  }}
                >
                  Disconnect
                </button>
              ) : (
                <button className="btn btn--brand" onClick={() => setWhatsAppOpen(true)}>
                  Connect WhatsApp
                </button>
              )}
            </div>
          </div>

          {/* SMTP */}
          <div className="card">
            <div className="row row--between wrap" style={{ gap: "1rem" }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div className="card__title" style={{ margin: 0 }}>SMTP</div>
                <p className="small muted" style={{ marginTop: ".3rem" }}>
                  {data.smtp
                    ? `Connected · ${data.smtp.host}:${data.smtp.port}`
                    : "Review request emails (quick requests and campaigns) will be sent from your own email address instead of the default one."}
                </p>
              </div>
              <div className="row" style={{ gap: ".5rem" }}>
                <button className="btn btn--ghost" onClick={() => setSmtpOpen(true)}>
                  {data.smtp ? "Your SMTP" : "Connect SMTP"}
                </button>
                {data.smtp && (
                  <button
                    className="btn btn--ghost"
                    style={{ color: "var(--ds-danger)" }}
                    onClick={() => {
                      setSmtpDisconnect(true);
                      setSmtpChecked(false);
                    }}
                  >
                    Disconnect
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Twilio */}
          <div className="card">
            <div className="row row--between wrap" style={{ gap: "1rem" }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div className="card__title" style={{ margin: 0 }}>Twilio</div>
                <p className="small muted" style={{ marginTop: ".3rem" }}>
                  {data.twilio
                    ? `Connected · ${data.twilio.phoneNumber}`
                    : "Review request SMS (quick requests and campaigns) will be sent from your Twilio number. Twilio bills these SMS directly, so they don't use your SMS credits."}
                </p>
              </div>
              <div className="row" style={{ gap: ".5rem" }}>
                <button className="btn btn--ghost" onClick={() => setTwilioOpen(true)}>
                  {data.twilio ? "Your Twilio" : "Connect Twilio"}
                </button>
                {data.twilio && (
                  <button
                    className="btn btn--ghost"
                    style={{ color: "var(--ds-danger)" }}
                    onClick={() => {
                      setTwilioDisconnect(true);
                      setTwilioChecked(false);
                    }}
                  >
                    Disconnect
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Connect URL dialog (review site / social) */}
      {connectTarget && (
        <Overlay onClose={() => setConnectTarget(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Integrate {connectTarget.name}</h2>
          <p className="small muted">
            To integrate your {connectTarget.name} business page, please provide the direct URL to your official{" "}
            {connectTarget.name} listing (e.g., https://www.{connectTarget.key}.com/your-business-name).
          </p>
          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>URL</label>
            <input
              className="input"
              placeholder={`${connectTarget.name} business URL`}
              value={connectUrl}
              onChange={(e) => setConnectUrl(e.target.value)}
              autoFocus
            />
          </div>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setConnectTarget(null)}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={!connectUrl.trim() || save.isPending}
              onClick={() => {
                const { bucket, key, name } = connectTarget;
                patchState((s) => ({
                  ...s,
                  [bucket]: { ...s[bucket], [key]: { connected: true, account: connectUrl.trim() } },
                }));
                setConnectTarget(null);
                toast(`${name} connected successfully. Reviews will appear in about 10 minutes`);
              }}
            >
              Connect
            </button>
          </div>
        </Overlay>
      )}

      {/* Disconnect dialog (review site / social) */}
      {disconnectTarget && (
        <Overlay onClose={() => setDisconnectTarget(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Disconnect {disconnectTarget.name}</h2>
          <p className="small muted">
            By proceeding with this action, you will disconnect your {disconnectTarget.name} integration and the
            associated account <strong>{data[disconnectTarget.bucket][disconnectTarget.key]?.account ?? ""}</strong>.
            After disconnection, you will need to repeat the {disconnectTarget.name} integration process to
            restore functionality.
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={disconnectChecked}
              onChange={(e) => setDisconnectChecked(e.target.checked)}
            />
            I confirm that I want to disconnect this integration.
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setDisconnectTarget(null)}>Cancel</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!disconnectChecked || save.isPending}
              onClick={() => {
                const { bucket, key, name } = disconnectTarget;
                patchState((s) => {
                  const bucketCopy = { ...s[bucket] };
                  delete bucketCopy[key];
                  return { ...s, [bucket]: bucketCopy };
                });
                setDisconnectTarget(null);
                toast(`${name} disconnected successfully`);
              }}
            >
              Disconnect
            </button>
          </div>
        </Overlay>
      )}

      {/* WhatsApp connect dialog */}
      {whatsAppOpen && (
        <Overlay onClose={() => setWhatsAppOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Connect WhatsApp</h2>
          <p className="small muted" style={{ whiteSpace: "pre-line" }}>
            To connect WhatsApp, please log in via Facebook.{"\n"}Click the button below to open a pop-up window
            where you can sign in with your Facebook account.{"\n"}Once logged in, a guided onboarding process
            will help you link your WhatsApp Business number.
          </p>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setWhatsAppOpen(false)}>Cancel</button>
            <button
              className="btn btn--brand"
              onClick={() => {
                patchState((s) => ({ ...s, whatsapp: { connected: true, account: "+1 718-555-0142" } }));
                setWhatsAppOpen(false);
                toast("WhatsApp connected successfully");
              }}
            >
              Connect WhatsApp
            </button>
          </div>
        </Overlay>
      )}

      {/* WhatsApp disconnect dialog */}
      {whatsAppDisconnect && (
        <Overlay onClose={() => setWhatsAppDisconnect(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Disconnect WhatsApp</h2>
          <p className="small muted">Are you sure you want to disconnect WhatsApp? This action cannot be undone.</p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={whatsAppChecked}
              onChange={(e) => setWhatsAppChecked(e.target.checked)}
            />
            I confirm that I want to disconnect WhatsApp
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setWhatsAppDisconnect(false)}>Cancel</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!whatsAppChecked}
              onClick={() => {
                patchState((s) => ({ ...s, whatsapp: null }));
                setWhatsAppDisconnect(false);
                toast("WhatsApp disconnected successfully");
              }}
            >
              Disconnect
            </button>
          </div>
        </Overlay>
      )}

      {/* SMTP dialog */}
      {smtpOpen && (
        <Overlay onClose={() => setSmtpOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{data.smtp ? "Your SMTP" : "Connect your SMTP"}</h2>
          <p className="small muted">
            Review request emails (quick requests and campaigns) will be sent from your own email address instead
            of the default one.
          </p>

          <div className="card" style={{ marginTop: ".8rem", padding: ".8rem" }}>
            <b className="small">Server</b>
            <div className="grid" style={{ gridTemplateColumns: "1fr 100px" }}>
              <div className="field">
                <label>SMTP Host</label>
                <input
                  className="input"
                  placeholder="smtp.yourdomain.com"
                  value={smtpForm.host}
                  onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                />
              </div>
              <div className="field">
                <label>TLS Port</label>
                <input
                  className="input"
                  value={smtpForm.port}
                  onChange={(e) => setSmtpForm({ ...smtpForm, port: e.target.value })}
                />
              </div>
            </div>

            <b className="small">Auth</b>
            <div className="field">
              <label>Username</label>
              <input
                className="input"
                placeholder="noreply@yourdomain.com"
                value={smtpForm.username}
                onChange={(e) => setSmtpForm({ ...smtpForm, username: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Password</label>
              <input
                className="input"
                type="password"
                placeholder={data.smtp ? "Re-enter the password to save" : "Password"}
              />
            </div>

            <b className="small">Sender</b>
            <div className="field">
              <label>From Address</label>
              <input
                className="input"
                placeholder="noreply@yourdomain.com"
                value={smtpForm.fromAddress}
                onChange={(e) => setSmtpForm({ ...smtpForm, fromAddress: e.target.value })}
              />
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setSmtpOpen(false)}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={!smtpForm.host || !smtpForm.username}
              onClick={() => {
                patchState((s) => ({ ...s, smtp: smtpForm }));
                setSmtpOpen(false);
                toast(data.smtp ? "SMTP settings updated successfully" : "SMTP connected successfully");
              }}
            >
              {data.smtp ? "Save" : "Connect SMTP"}
            </button>
          </div>
        </Overlay>
      )}

      {/* SMTP disconnect dialog */}
      {smtpDisconnect && (
        <Overlay onClose={() => setSmtpDisconnect(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Disconnect SMTP</h2>
          <p className="small muted">Review request emails will be sent again with your agency’s email settings.</p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input type="checkbox" checked={smtpChecked} onChange={(e) => setSmtpChecked(e.target.checked)} />
            I confirm that I want to disconnect my SMTP
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setSmtpDisconnect(false)}>Cancel</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!smtpChecked}
              onClick={() => {
                patchState((s) => ({ ...s, smtp: null }));
                setSmtpDisconnect(false);
                toast("SMTP disconnected successfully");
              }}
            >
              Disconnect
            </button>
          </div>
        </Overlay>
      )}

      {/* Twilio dialog */}
      {twilioOpen && (
        <Overlay onClose={() => setTwilioOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{data.twilio ? "Your Twilio" : "Connect Twilio"}</h2>
          <p className="small muted">
            Review request SMS (quick requests and campaigns) will be sent from your Twilio number. Twilio bills
            these SMS directly, so they don't use your SMS credits.
          </p>

          <div className="card" style={{ marginTop: ".8rem", padding: ".8rem" }}>
            <b className="small">Account</b>
            <div className="field">
              <label>Account SID</label>
              <input
                className="input"
                placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={twilioForm.accountSid}
                onChange={(e) => setTwilioForm({ ...twilioForm, accountSid: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Auth Token</label>
              <input
                className="input"
                type="password"
                placeholder={data.twilio ? "Leave empty to keep the current token" : "Auth Token"}
              />
            </div>

            <b className="small">Sender</b>
            <div className="field">
              <label>Phone number</label>
              <input
                className="input"
                placeholder="+14155550123"
                value={twilioForm.phoneNumber}
                onChange={(e) => setTwilioForm({ ...twilioForm, phoneNumber: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Messaging Service SID</label>
              <input
                className="input"
                placeholder="MGxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={twilioForm.messagingServiceSid}
                onChange={(e) => setTwilioForm({ ...twilioForm, messagingServiceSid: e.target.value })}
              />
            </div>
          </div>

          <div className="card" style={{ marginTop: ".7rem", padding: ".7rem", background: "var(--ds-primary-5)" }}>
            <b className="small">Opt-out</b>
            <p className="small muted" style={{ marginTop: ".25rem" }}>
              Twilio does not add an opt-out link. Write it yourself at the end of your SMS templates, for example
              "Reply STOP to unsubscribe". The word STOP must be there: Twilio uses it to unsubscribe the recipient.
            </p>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setTwilioOpen(false)}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={!twilioForm.accountSid || !twilioForm.phoneNumber}
              onClick={() => {
                patchState((s) => ({ ...s, twilio: twilioForm }));
                setTwilioOpen(false);
                toast(data.twilio ? "Twilio settings updated successfully" : "Twilio connected successfully");
              }}
            >
              {data.twilio ? "Save" : "Connect Twilio"}
            </button>
          </div>
        </Overlay>
      )}

      {/* Twilio disconnect dialog */}
      {twilioDisconnect && (
        <Overlay onClose={() => setTwilioDisconnect(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Disconnect Twilio</h2>
          <p className="small muted">
            Review request SMS will be sent again with the default SMS channel and will use your SMS credits.
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input type="checkbox" checked={twilioChecked} onChange={(e) => setTwilioChecked(e.target.checked)} />
            I confirm that I want to disconnect Twilio
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setTwilioDisconnect(false)}>Cancel</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!twilioChecked}
              onClick={() => {
                patchState((s) => ({ ...s, twilio: null }));
                setTwilioDisconnect(false);
                toast("Twilio disconnected successfully");
              }}
            >
              Disconnect
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
