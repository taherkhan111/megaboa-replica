import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { apiGetOptInSettings, apiSaveOptInSettings } from "../lib/peopleApi";
import type { OptInSettings } from "../types";
import { Spinner, useToast } from "../components/ui";

export default function OptInPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useQuery({ queryKey: ["optin"], queryFn: apiGetOptInSettings });
  const [draft, setDraft] = useState<OptInSettings | null>(null);
  const [qr, setQr] = useState("");

  useEffect(() => {
    if (settings && !draft) setDraft(settings);
  }, [settings, draft]);

  useEffect(() => {
    if (settings) {
      QRCode.toDataURL(`https://${settings.shortUrl}`, { width: 300, margin: 1 })
        .then(setQr)
        .catch(() => {});
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: apiSaveOptInSettings,
    onSuccess: (saved) => {
      queryClient.setQueryData(["optin"], saved);
      toast("Opt-in page saved ✓");
    },
  });

  if (isLoading || !draft) return <Spinner label="Loading opt-in page…" />;

  function update<K extends keyof OptInSettings>(key: K, value: OptInSettings[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  }

  const fullUrl = `https://${draft.shortUrl}`;

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Opt-In Page</h1>
          <p className="muted">A public sign-up page that grows your contact list — submissions land in Contacts with the Newsletter tag.</p>
        </div>
        <div className="row">
          <a className="btn btn--ghost" href="/preview/optin" target="_blank" rel="noreferrer">Open live preview ↗</a>
          <button className="btn btn--brand" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate(draft)}>
            {saveMutation.isPending ? "Saving…" : "Save page"}
          </button>
        </div>
      </div>

      <div className="grid grid--2" style={{ gridTemplateColumns: "1fr 300px" }}>
        <div className="card">
          <div className="card__title">Content</div>
          <div className="ct__form" style={{ marginTop: 0 }}>
            <div className="field">
              <label>Page URL</label>
              <input className="input" value={draft.shortUrl} onChange={(e) => update("shortUrl", e.target.value)} />
            </div>
            <div className="field">
              <label>Title</label>
              <input className="input" value={draft.title} onChange={(e) => update("title", e.target.value)} />
            </div>
            <div className="field">
              <label>Subtitle</label>
              <textarea className="textarea" rows={2} value={draft.subtitle} onChange={(e) => update("subtitle", e.target.value)} />
            </div>
            <div className="field">
              <label>Button text</label>
              <input className="input" value={draft.buttonText} onChange={(e) => update("buttonText", e.target.value)} />
            </div>
            <div className="field">
              <label>Thank-you message</label>
              <textarea className="textarea" rows={2} value={draft.thankYouText} onChange={(e) => update("thankYouText", e.target.value)} />
            </div>
          </div>

          <div className="card__title" style={{ marginTop: "1.2rem" }}>Rules</div>
          <label className="row row--between lk__toggle" style={{ marginBottom: "0.5rem" }}>
            <span className="small" style={{ fontWeight: 600 }}>Require phone number</span>
            <input type="checkbox" checked={draft.requirePhone} onChange={(e) => update("requirePhone", e.target.checked)} />
          </label>
          <label className="row row--between lk__toggle" style={{ marginBottom: "0.5rem" }}>
            <span className="small" style={{ fontWeight: 600 }}>Require email address</span>
            <input type="checkbox" checked={draft.requireEmail} onChange={(e) => update("requireEmail", e.target.checked)} />
          </label>
          {draft.requirePhone && draft.requireEmail && (
            <p className="muted small">Tip: the real app requires at least one contact method.</p>
          )}
          <label className="row row--between lk__toggle" style={{ marginBottom: "0.5rem" }}>
            <span className="small" style={{ fontWeight: 600 }}>Redirect straight to the Review Link (skip thank-you)</span>
            <input type="checkbox" checked={draft.redirectReviewLink} onChange={(e) => update("redirectReviewLink", e.target.checked)} />
          </label>
          <label className="row row--between lk__toggle">
            <span className="small" style={{ fontWeight: 600 }}>Disable branding</span>
            <input type="checkbox" checked={draft.disableBranding} onChange={(e) => update("disableBranding", e.target.checked)} />
          </label>
        </div>

        <div className="card" style={{ alignSelf: "start", display: "flex", flexDirection: "column", gap: "0.7rem" }}>
          <div className="card__title">Opt-In QR</div>
          {qr && <img src={qr} alt="Opt-in QR code" style={{ width: "100%", maxWidth: 230, margin: "0 auto", borderRadius: 12, border: "1px solid var(--ds-main-border)" }} />}
          <p className="small muted" style={{ textAlign: "center" }}>“Join Our Newsletter!” — put it on receipts and table tents.</p>
          <button className="btn btn--ghost btn--block" onClick={() => {
            const a = document.createElement("a");
            a.href = qr;
            a.download = "optin-qr.png";
            a.click();
            toast("QR code downloaded");
          }}>
            Download PNG
          </button>
          <button className="btn btn--soft btn--block" onClick={() => {
            navigator.clipboard?.writeText(fullUrl);
            toast("Opt-in link copied");
          }}>
            Copy link
          </button>
          <div className="lk__url small">{fullUrl}</div>
        </div>
      </div>
    </div>
  );
}
