import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { apiGetReviewLink, apiSaveReviewLink } from "../lib/engagementApi";
import type { ReviewLinkSettings } from "../types";
import { Spinner, useToast } from "../components/ui";

export default function ReviewLinkPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useQuery({ queryKey: ["reviewLink"], queryFn: apiGetReviewLink });
  const [qr, setQr] = useState<string>("");
  const [draft, setDraft] = useState<ReviewLinkSettings | null>(null);

  useEffect(() => {
    if (settings && !draft) setDraft(settings);
  }, [settings, draft]);

  useEffect(() => {
    if (settings) {
      QRCode.toDataURL(`https://${settings.shortUrl}`, { width: 320, margin: 1, color: { dark: "#1d1d1f", light: "#ffffff" } })
        .then(setQr)
        .catch(() => setQr(""));
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: apiSaveReviewLink,
    onSuccess: (saved) => {
      queryClient.setQueryData(["reviewLink"], saved);
      toast("Review link settings saved ✓");
    },
  });

  if (isLoading || !draft) return <Spinner label="Loading review link…" />;

  const fullUrl = `https://${draft.shortUrl}`;

  function update<K extends keyof ReviewLinkSettings>(key: K, value: ReviewLinkSettings[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Review Link</h1>
          <p className="muted">One smart link that routes happy customers to public review sites and unhappy ones to private feedback.</p>
        </div>
        <div className="row">
          <a className="btn btn--ghost" href="/preview/review-link" target="_blank" rel="noreferrer">
            Open live preview ↗
          </a>
          <button className="btn btn--brand" disabled={saveMutation.isPending} onClick={() => saveMutation.mutate(draft)}>
            {saveMutation.isPending ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>

      <div className="grid grid--2" style={{ gridTemplateColumns: "1fr 320px" }}>
        {/* left: funnel */}
        <div className="card">
          <div className="card__title">Link funnel</div>
          <div className="funnel">
            <div className="funnel__node funnel__node--main">
              <b>Experience Page</b>
              <span className="small muted">Visitor rates their visit (stars, faces or thumbs)</span>
            </div>
            <div className="funnel__arrows">
              <div className="funnel__branch">
                <span className="funnel__branchLabel funnel__branchLabel--up">
                  {draft.ratingThreshold}★ and up
                </span>
                <span className="funnel__arrow">→</span>
              </div>
              <div className="funnel__branch">
                <span className="funnel__branchLabel funnel__branchLabel--down">below {draft.ratingThreshold}★</span>
                <span className="funnel__arrow">→</span>
              </div>
            </div>
            <div className="funnel__split">
              <div className="funnel__node funnel__node--good">
                <b>Review Page</b>
                <span className="small muted">Sends happy customers to Google / Facebook{draft.aiSuggestion ? " · AI helps them write the review" : ""}</span>
                <span className="funnel__tail">→ Thank You (public)</span>
              </div>
              <div className="funnel__node funnel__node--bad">
                <b>Contact Page</b>
                <span className="small muted">Captures negative experiences as private feedback, replied by email</span>
                <span className="funnel__tail">→ Thank You (private)</span>
              </div>
            </div>
          </div>

          <div className="card__title" style={{ marginTop: "1.2rem" }}>Settings</div>
          <div className="lk__settings">
            <div className="field">
              <label>Custom short link</label>
              <input className="input" value={draft.shortUrl} onChange={(e) => update("shortUrl", e.target.value)} />
            </div>
            <div className="field">
              <label>Rating threshold — {draft.ratingThreshold}★ and up go public</label>
              <input
                type="range"
                min={1}
                max={5}
                value={draft.ratingThreshold}
                onChange={(e) => update("ratingThreshold", Number(e.target.value))}
              />
            </div>
            <Toggle label="AI Review Suggestion — AI helps customers write their review" checked={draft.aiSuggestion} onChange={(v) => update("aiSuggestion", v)} />
            <Toggle label="Require personal-data consent checkbox" checked={draft.requireConsent} onChange={(v) => update("requireConsent", v)} />
            <Toggle label="Disable branding (remove 'Powered by')" checked={draft.disableBranding} onChange={(v) => update("disableBranding", v)} />
          </div>
        </div>

        {/* right: QR */}
        <div className="card lk__qrCard">
          <div className="card__title">QR code</div>
          {qr ? <img className="lk__qr" src={qr} alt="Review link QR code" /> : <Spinner />}
          <p className="small muted" style={{ textAlign: "center" }}>
            “Scan the QR code to leave us a review” — print it for tables, receipts and kiosks.
          </p>
          <button className="btn btn--ghost btn--block" onClick={() => {
            const a = document.createElement("a");
            a.href = qr;
            a.download = "review-qr.png";
            a.click();
            toast("QR code downloaded");
          }}>
            Download PNG
          </button>
          <button className="btn btn--soft btn--block" onClick={() => {
            navigator.clipboard?.writeText(fullUrl);
            toast("Review link copied to clipboard");
          }}>
            Copy link
          </button>
          <div className="lk__url small">{fullUrl}</div>
        </div>
      </div>

      <style>{`
        .funnel { display: flex; flex-direction: column; gap: .4rem; }
        .funnel__node { border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: .7rem .9rem; display: flex; flex-direction: column; gap: .15rem; }
        .funnel__node--main { background: var(--brand-tint); border-color: rgba(106,158,46,.4); }
        .funnel__node--good { background: rgba(51,176,116,.08); border-color: rgba(51,176,116,.4); }
        .funnel__node--bad { background: rgba(47,124,209,.07); border-color: rgba(47,124,209,.35); }
        .funnel__arrows { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; padding: .3rem 0 .1rem .9rem; }
        .funnel__branch { position: relative; display: flex; align-items: center; gap: .4rem; }
        .funnel__branchLabel { font-size: 11px; font-weight: 700; padding: .1rem .5rem; border-radius: 99px; }
        .funnel__branchLabel--up { background: rgba(51,176,116,.15); color: var(--ds-main-green-dark); }
        .funnel__branchLabel--down { background: rgba(47,124,209,.12); color: var(--ds-info); }
        .funnel__arrow { color: var(--ds-primary-20); }
        .funnel__split { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
        .funnel__tail { font-size: 12px; font-weight: 700; color: var(--ds-primary-50); margin-top: .3rem; }
        .lk__settings { display: flex; flex-direction: column; gap: .8rem; }
        .lk__qrCard { display: flex; flex-direction: column; gap: .7rem; align-self: start; }
        .lk__qr { width: 100%; max-width: 240px; margin: 0 auto; border-radius: 12px; border: 1px solid var(--ds-main-border); }
        .lk__url { text-align: center; color: var(--brand-dark); font-weight: 600; word-break: break-all; }
        @media (max-width: 900px) { .grid--2 { grid-template-columns: 1fr !important; } .funnel__split, .funnel__arrows { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="row row--between lk__toggle">
      <span className="small" style={{ fontWeight: 600 }}>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
