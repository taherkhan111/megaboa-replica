import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import { apiGetReviewLink } from "../../lib/engagementApi";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, CopyButton } from "./common";

/**
 * Settings → QR Code: the review-link QR card (kiosk mode, PNG download)
 * and the Canva template card — real copy from the qrCode namespace.
 */

export default function QrCodePage() {
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ["engagement", "reviewLink"], queryFn: apiGetReviewLink });
  const [qr, setQr] = useState<string | null>(null);

  const url = data ? `https://${data.shortUrl}` : "";

  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, { width: 320, margin: 1, color: { dark: "#1d1d1f", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [url]);

  if (isLoading || !data) return <Spinner label="Loading QR code…" />;

  function downloadPng() {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr;
    a.download = "megaboa-qr-code.png";
    a.click();
    toast("QR code downloaded");
  }

  return (
    <div>
      <PageHead title="QR Code" description="Turn every in-store visit into a review with a scannable code." />

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <div className="card" style={{ textAlign: "center" }}>
          <div className="card__title" style={{ textAlign: "left" }}>QR Code</div>
          <p className="small muted" style={{ textAlign: "left", marginBottom: ".8rem" }}>
            Display this QR code in your business location to make it effortless for customers to leave a review
            simply by scanning it with their phone’s camera.
          </p>

          <div style={{ display: "inline-block", padding: ".8rem", background: "#fff", border: "1px solid var(--ds-main-border)", borderRadius: "var(--ds-corners)" }}>
            {qr ? (
              <img src={qr} alt="Review QR code" style={{ width: 220, height: 220, display: "block" }} />
            ) : (
              <div style={{ width: 220, height: 220 }} />
            )}
          </div>

          <p className="small muted" style={{ margin: ".7rem 0" }}>
            <b>Review Link</b>
            <span style={{ display: "block", wordBreak: "break-all" }}>{url}</span>
          </p>

          <div className="row" style={{ gap: ".5rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              className="btn btn--ghost"
              onClick={() => {
                window.open(url, "_blank", "noopener");
                toast("Kiosk mode opened in a new tab");
              }}
            >
              Kiosk Mode
            </button>
            <button className="btn btn--brand" onClick={downloadPng}>Download PNG</button>
            <CopyButton text={url} toastLabel="Review link copied" />
          </div>
        </div>

        <div className="card" style={{ textAlign: "center" }}>
          <div className="card__title" style={{ textAlign: "left" }}>Canva Template</div>
          <p className="small muted" style={{ textAlign: "left", marginBottom: ".8rem" }}>
            Use our Canva template to create custom marketing materials featuring your QR code. Easily customize
            the design to match your brand and print it for in-store promotions.
          </p>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 220,
              borderRadius: "var(--ds-corners)",
              background: "linear-gradient(135deg, var(--brand-tint), rgba(106,158,46,.25))",
              border: "1px dashed var(--brand)",
              color: "var(--brand-dark)",
              fontWeight: 800,
              letterSpacing: ".08em",
            }}
          >
            CANVA TEMPLATE
          </div>

          <div className="row" style={{ justifyContent: "center", marginTop: "1rem" }}>
            <button
              className="btn btn--brand"
              onClick={() => toast("The Canva template opens in Canva in the real app.")}
            >
              Open Canva Template
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
