import { useState } from "react";
import { Overlay } from "../ContactsPage";
import { useTranslation } from "react-i18next";
import { useToast } from "../../components/ui";
import { PageHead, CopyButton } from "./common";
import { useQuery } from "@tanstack/react-query";
import { apiGetAccount } from "../../lib/settingsApi";
import { useActiveBusiness } from "../../store/auth";

/**
 * Settings → Automate: Your Keys, API Documentation, Zapier and Google
 * Sheets integration cards (real copy from the automate namespace).
 */

export default function AutomatePage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [keysOpen, setKeysOpen] = useState(false);
  const business = useActiveBusiness();
  const { data } = useQuery({ queryKey: ["settings", "account"], queryFn: apiGetAccount });

  const CARDS: { titleKey: string; descKey: string; buttonKey: string; action: () => void }[] = [
    {
      titleKey: "setAutomate.yourKeys",
      descKey: "setAutomate.yourKeysDesc",
      buttonKey: "setAutomate.viewKeys",
      action: () => setKeysOpen(true),
    },
    {
      titleKey: "setAutomate.apiDocs",
      descKey: "setAutomate.apiDocsDesc",
      buttonKey: "setAutomate.openApiDocs",
      action: () => toast(t("setAutomate.apiDocsToast")),
    },
    {
      titleKey: "setAutomate.zapier",
      descKey: "setAutomate.zapierDesc",
      buttonKey: "setAutomate.goZapier",
      action: () => window.open("https://zapier.com/apps", "_blank", "noopener"),
    },
    {
      titleKey: "setAutomate.sheets",
      descKey: "setAutomate.sheetsDesc",
      buttonKey: "setAutomate.goIntegration",
      action: () => toast(t("setAutomate.sheetsToast")),
    },
  ];

  return (
    <div>
      <PageHead title={t("setAutomate.title")} description={t("setAutomate.desc")} />

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
        {CARDS.map((card) => (
          <div key={card.titleKey} className="card" style={{ display: "flex", flexDirection: "column" }}>
            <div className="card__title" style={{ margin: 0 }}>{t(card.titleKey)}</div>
            <p className="small muted" style={{ marginTop: ".4rem", flex: 1 }}>{t(card.descKey)}</p>
            <button
              className={`btn ${card.titleKey === "setAutomate.yourKeys" ? "btn--brand" : "btn--ghost"}`}
              style={{ marginTop: ".9rem" }}
              onClick={card.action}
            >
              {t(card.buttonKey)}
            </button>
          </div>
        ))}
      </div>

      {keysOpen && (
        <Overlay onClose={() => setKeysOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setAutomate.yourKeys")}</h2>
          <p className="small muted">{t("setAutomate.yourKeysDesc")}</p>

          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>{t("setAutomate.apiKey")}</label>
            <div className="row" style={{ gap: ".5rem" }}>
              <code className="input" style={{ flex: 1, fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis" }}>
                {data?.apiKey ?? "—"}
              </code>
              <CopyButton text={data?.apiKey ?? ""} toastLabel={t("setAutomate.apiKeyCopied")} />
            </div>
          </div>

          <div className="field">
            <label>{t("setAutomate.businessId")}</label>
            <div className="row" style={{ gap: ".5rem" }}>
              <code className="input" style={{ flex: 1, fontFamily: "monospace" }}>
                {business?.id ?? "—"}
              </code>
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setKeysOpen(false)}>{t("common.close")}</button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
