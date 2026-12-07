import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import { useTranslation } from "react-i18next";
import { apiGetReviewLink } from "../../lib/engagementApi";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, CopyButton } from "./common";

/**
 * Settings → QR Code: the review-link QR card (kiosk mode, PNG download)
 * and the Canva template card — real copy from the qrCode namespace.
 * Strings live in locales/{en,es}/setQr.json.
 */

export default function QrCodePage() {
  const { t } = useTranslation();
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

  if (isLoading || !data) return <Spinner label={t("setQr.loading")} />;

  function downloadPng() {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr;
    a.download = "megaboa-qr-code.png";
    a.click();
    toast(t("setQr.downloadedToast"));
  }

  return (
    <div>
      <PageHead title={t("setQr.title")} description={t("setQr.desc")} />

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <div className="card" style={{ textAlign: "center" }}>
          <div className="card__title" style={{ textAlign: "left" }}>{t("setQr.title")}</div>
          <p className="small muted" style={{ textAlign: "left", marginBottom: ".8rem" }}>
            {t("setQr.qrHelp")}
          </p>

          <div style={{ display: "inline-block", padding: ".8rem", background: "#fff", border: "1px solid var(--ds-main-border)", borderRadius: "var(--ds-corners)" }}>
            {qr ? (
              <img src={qr} alt={t("setQr.qrAlt")} style={{ width: 220, height: 220, display: "block" }} />
            ) : (
              <div style={{ width: 220, height: 220 }} />
            )}
          </div>

          <p className="small muted" style={{ margin: ".7rem 0" }}>
            <b>{t("setQr.reviewLink")}</b>
            <span style={{ display: "block", wordBreak: "break-all" }}>{url}</span>
          </p>

          <div className="row" style={{ gap: ".5rem", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              className="btn btn--ghost"
              onClick={() => {
                window.open(url, "_blank", "noopener");
                toast(t("setQr.kioskToast"));
              }}
            >
              {t("setQr.kioskMode")}
            </button>
            <button className="btn btn--brand" onClick={downloadPng}>{t("setQr.downloadPng")}</button>
            <CopyButton text={url} toastLabel={t("setQr.reviewLinkCopied")} />
          </div>
        </div>

        <div className="card" style={{ textAlign: "center" }}>
          <div className="card__title" style={{ textAlign: "left" }}>{t("setQr.canvaTitle")}</div>
          <p className="small muted" style={{ textAlign: "left", marginBottom: ".8rem" }}>
            {t("setQr.canvaHelp")}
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
              onClick={() => toast(t("setQr.canvaToast"))}
            >
              {t("setQr.openCanva")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
