import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetIntegrations, apiSaveIntegrations } from "../../lib/settingsApi";
import type { IntegrationState, SmtpConfig, TwilioConfig } from "../../types";
import { Overlay } from "../ContactsPage";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, Tabs } from "./common";

/**
 * Settings → Integrations: Review Sites / Social Media / Text Channels
 * tabs. WhatsApp, SMTP and Twilio use the real connect/disconnect dialog
 * copy; review-site and social cards connect/disconnect inline.
 * Strings live in locales/{en,es}/setIntegrations.json.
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
  const { t } = useTranslation();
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

  if (isLoading || !data) return <Spinner label={t("setIntegrations.loading")} />;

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
            {t("setIntegrations.disconnect")}
          </button>
        ) : (
          <button
            className="btn btn--brand btn--sm"
            onClick={() => {
              setConnectTarget({ bucket, key: item.key, name: item.name });
              setConnectUrl("");
            }}
          >
            {t("setIntegrations.connect")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      <PageHead title={t("setIntegrations.title")} description={t("setIntegrations.desc")} />

      <Tabs<TabId>
        tabs={[
          { id: "reviewSites", label: t("setIntegrations.tabReviewSites") },
          { id: "socialMedia", label: t("setIntegrations.tabSocialMedia") },
          { id: "textChannels", label: t("setIntegrations.tabTextChannels") },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "reviewSites" && (
        <div className="card">
          <div className="card__title">{t("setIntegrations.cardReviewSites")}</div>
          {REVIEW_SITES.map((site) => renderCard("reviewSites", site))}
          <p className="small muted" style={{ marginTop: ".7rem" }}>
            {t("setIntegrations.reviewSitesHelp")}
          </p>
        </div>
      )}

      {tab === "socialMedia" && (
        <div className="card">
          <div className="card__title">{t("setIntegrations.cardSocialMedia")}</div>
          {SOCIAL_SITES.map((site) => renderCard("social", site))}
          <p className="small muted" style={{ marginTop: ".7rem" }}>
            {t("setIntegrations.socialMediaHelp")}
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
                    ? t("setIntegrations.connectedStatus", { info: data.whatsapp.account ?? "" })
                    : t("setIntegrations.whatsappCardDesc")}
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
                  {t("setIntegrations.disconnect")}
                </button>
              ) : (
                <button className="btn btn--brand" onClick={() => setWhatsAppOpen(true)}>
                  {t("setIntegrations.connectWhatsApp")}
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
                    ? t("setIntegrations.connectedStatus", { info: `${data.smtp.host}:${data.smtp.port}` })
                    : t("setIntegrations.smtpHelp")}
                </p>
              </div>
              <div className="row" style={{ gap: ".5rem" }}>
                <button className="btn btn--ghost" onClick={() => setSmtpOpen(true)}>
                  {data.smtp ? t("setIntegrations.yourSmtp") : t("setIntegrations.connectSmtp")}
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
                    {t("setIntegrations.disconnect")}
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
                    ? t("setIntegrations.connectedStatus", { info: data.twilio.phoneNumber })
                    : t("setIntegrations.twilioHelp")}
                </p>
              </div>
              <div className="row" style={{ gap: ".5rem" }}>
                <button className="btn btn--ghost" onClick={() => setTwilioOpen(true)}>
                  {data.twilio ? t("setIntegrations.yourTwilio") : t("setIntegrations.connectTwilio")}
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
                    {t("setIntegrations.disconnect")}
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
          <h2 style={{ fontSize: 19, marginTop: 0 }}>
            {t("setIntegrations.integrateTitle", { name: connectTarget.name })}
          </h2>
          <p className="small muted">
            {t("setIntegrations.integrateDesc", { name: connectTarget.name, key: connectTarget.key })}
          </p>
          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>{t("setIntegrations.urlLabel")}</label>
            <input
              className="input"
              placeholder={t("setIntegrations.urlPlaceholder", { name: connectTarget.name })}
              value={connectUrl}
              onChange={(e) => setConnectUrl(e.target.value)}
              autoFocus
            />
          </div>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setConnectTarget(null)}>{t("common.cancel")}</button>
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
                toast(t("setIntegrations.connectedToast", { name }));
              }}
            >
              {t("setIntegrations.connect")}
            </button>
          </div>
        </Overlay>
      )}

      {/* Disconnect dialog (review site / social) */}
      {disconnectTarget && (
        <Overlay onClose={() => setDisconnectTarget(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>
            {t("setIntegrations.disconnectTitle", { name: disconnectTarget.name })}
          </h2>
          <p className="small muted">
            {t("setIntegrations.disconnectDescBefore", { name: disconnectTarget.name })}{" "}
            <strong>{data[disconnectTarget.bucket][disconnectTarget.key]?.account ?? ""}</strong>
            {t("setIntegrations.disconnectDescAfter", { name: disconnectTarget.name })}
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={disconnectChecked}
              onChange={(e) => setDisconnectChecked(e.target.checked)}
            />
            {t("setIntegrations.confirmDisconnect")}
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setDisconnectTarget(null)}>{t("common.cancel")}</button>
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
                toast(t("setIntegrations.disconnectedToast", { name }));
              }}
            >
              {t("setIntegrations.disconnect")}
            </button>
          </div>
        </Overlay>
      )}

      {/* WhatsApp connect dialog */}
      {whatsAppOpen && (
        <Overlay onClose={() => setWhatsAppOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setIntegrations.whatsappConnectTitle")}</h2>
          <p className="small muted" style={{ whiteSpace: "pre-line" }}>
            {t("setIntegrations.whatsappConnectHelp")}
          </p>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setWhatsAppOpen(false)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              onClick={() => {
                patchState((s) => ({ ...s, whatsapp: { connected: true, account: "+1 718-555-0142" } }));
                setWhatsAppOpen(false);
                toast(t("setIntegrations.whatsappConnectedToast"));
              }}
            >
              {t("setIntegrations.connectWhatsApp")}
            </button>
          </div>
        </Overlay>
      )}

      {/* WhatsApp disconnect dialog */}
      {whatsAppDisconnect && (
        <Overlay onClose={() => setWhatsAppDisconnect(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setIntegrations.whatsappDisconnectTitle")}</h2>
          <p className="small muted">{t("setIntegrations.whatsappDisconnectDesc")}</p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={whatsAppChecked}
              onChange={(e) => setWhatsAppChecked(e.target.checked)}
            />
            {t("setIntegrations.whatsappConfirm")}
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setWhatsAppDisconnect(false)}>{t("common.cancel")}</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!whatsAppChecked}
              onClick={() => {
                patchState((s) => ({ ...s, whatsapp: null }));
                setWhatsAppDisconnect(false);
                toast(t("setIntegrations.whatsappDisconnectedToast"));
              }}
            >
              {t("setIntegrations.disconnect")}
            </button>
          </div>
        </Overlay>
      )}

      {/* SMTP dialog */}
      {smtpOpen && (
        <Overlay onClose={() => setSmtpOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>
            {data.smtp ? t("setIntegrations.yourSmtp") : t("setIntegrations.connectYourSmtp")}
          </h2>
          <p className="small muted">
            {t("setIntegrations.smtpHelp")}
          </p>

          <div className="card" style={{ marginTop: ".8rem", padding: ".8rem" }}>
            <b className="small">{t("setIntegrations.serverSection")}</b>
            <div className="grid" style={{ gridTemplateColumns: "1fr 100px" }}>
              <div className="field">
                <label>{t("setIntegrations.smtpHost")}</label>
                <input
                  className="input"
                  placeholder="smtp.yourdomain.com"
                  value={smtpForm.host}
                  onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t("setIntegrations.tlsPort")}</label>
                <input
                  className="input"
                  value={smtpForm.port}
                  onChange={(e) => setSmtpForm({ ...smtpForm, port: e.target.value })}
                />
              </div>
            </div>

            <b className="small">{t("setIntegrations.authSection")}</b>
            <div className="field">
              <label>{t("setIntegrations.username")}</label>
              <input
                className="input"
                placeholder="noreply@yourdomain.com"
                value={smtpForm.username}
                onChange={(e) => setSmtpForm({ ...smtpForm, username: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("setIntegrations.password")}</label>
              <input
                className="input"
                type="password"
                placeholder={data.smtp ? t("setIntegrations.reenterPassword") : t("setIntegrations.password")}
              />
            </div>

            <b className="small">{t("setIntegrations.senderSection")}</b>
            <div className="field">
              <label>{t("setIntegrations.fromAddress")}</label>
              <input
                className="input"
                placeholder="noreply@yourdomain.com"
                value={smtpForm.fromAddress}
                onChange={(e) => setSmtpForm({ ...smtpForm, fromAddress: e.target.value })}
              />
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setSmtpOpen(false)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={!smtpForm.host || !smtpForm.username}
              onClick={() => {
                patchState((s) => ({ ...s, smtp: smtpForm }));
                setSmtpOpen(false);
                toast(data.smtp ? t("setIntegrations.smtpSavedToast") : t("setIntegrations.smtpConnectedToast"));
              }}
            >
              {data.smtp ? t("common.save") : t("setIntegrations.connectSmtp")}
            </button>
          </div>
        </Overlay>
      )}

      {/* SMTP disconnect dialog */}
      {smtpDisconnect && (
        <Overlay onClose={() => setSmtpDisconnect(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setIntegrations.smtpDisconnectTitle")}</h2>
          <p className="small muted">{t("setIntegrations.smtpDisconnectDesc")}</p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input type="checkbox" checked={smtpChecked} onChange={(e) => setSmtpChecked(e.target.checked)} />
            {t("setIntegrations.smtpConfirm")}
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setSmtpDisconnect(false)}>{t("common.cancel")}</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!smtpChecked}
              onClick={() => {
                patchState((s) => ({ ...s, smtp: null }));
                setSmtpDisconnect(false);
                toast(t("setIntegrations.smtpDisconnectedToast"));
              }}
            >
              {t("setIntegrations.disconnect")}
            </button>
          </div>
        </Overlay>
      )}

      {/* Twilio dialog */}
      {twilioOpen && (
        <Overlay onClose={() => setTwilioOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>
            {data.twilio ? t("setIntegrations.yourTwilio") : t("setIntegrations.connectTwilio")}
          </h2>
          <p className="small muted">
            {t("setIntegrations.twilioHelp")}
          </p>

          <div className="card" style={{ marginTop: ".8rem", padding: ".8rem" }}>
            <b className="small">{t("setIntegrations.accountSection")}</b>
            <div className="field">
              <label>{t("setIntegrations.accountSid")}</label>
              <input
                className="input"
                placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={twilioForm.accountSid}
                onChange={(e) => setTwilioForm({ ...twilioForm, accountSid: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("setIntegrations.authToken")}</label>
              <input
                className="input"
                type="password"
                placeholder={data.twilio ? t("setIntegrations.keepToken") : t("setIntegrations.authToken")}
              />
            </div>

            <b className="small">{t("setIntegrations.senderSection")}</b>
            <div className="field">
              <label>{t("setIntegrations.phoneNumber")}</label>
              <input
                className="input"
                placeholder="+14155550123"
                value={twilioForm.phoneNumber}
                onChange={(e) => setTwilioForm({ ...twilioForm, phoneNumber: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("setIntegrations.messagingServiceSid")}</label>
              <input
                className="input"
                placeholder="MGxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={twilioForm.messagingServiceSid}
                onChange={(e) => setTwilioForm({ ...twilioForm, messagingServiceSid: e.target.value })}
              />
            </div>
          </div>

          <div className="card" style={{ marginTop: ".7rem", padding: ".7rem", background: "var(--ds-primary-5)" }}>
            <b className="small">{t("setIntegrations.optOutSection")}</b>
            <p className="small muted" style={{ marginTop: ".25rem" }}>
              {t("setIntegrations.optOutHelp")}
            </p>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setTwilioOpen(false)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={!twilioForm.accountSid || !twilioForm.phoneNumber}
              onClick={() => {
                patchState((s) => ({ ...s, twilio: twilioForm }));
                setTwilioOpen(false);
                toast(data.twilio ? t("setIntegrations.twilioSavedToast") : t("setIntegrations.twilioConnectedToast"));
              }}
            >
              {data.twilio ? t("common.save") : t("setIntegrations.connectTwilio")}
            </button>
          </div>
        </Overlay>
      )}

      {/* Twilio disconnect dialog */}
      {twilioDisconnect && (
        <Overlay onClose={() => setTwilioDisconnect(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setIntegrations.twilioDisconnectTitle")}</h2>
          <p className="small muted">
            {t("setIntegrations.twilioDisconnectDesc")}
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input type="checkbox" checked={twilioChecked} onChange={(e) => setTwilioChecked(e.target.checked)} />
            {t("setIntegrations.twilioConfirm")}
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setTwilioDisconnect(false)}>{t("common.cancel")}</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!twilioChecked}
              onClick={() => {
                patchState((s) => ({ ...s, twilio: null }));
                setTwilioDisconnect(false);
                toast(t("setIntegrations.twilioDisconnectedToast"));
              }}
            >
              {t("setIntegrations.disconnect")}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
