import { useState } from "react";
import { Overlay } from "../ContactsPage";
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
  const toast = useToast();
  const [keysOpen, setKeysOpen] = useState(false);
  const business = useActiveBusiness();
  const { data } = useQuery({ queryKey: ["settings", "account"], queryFn: apiGetAccount });

  const CARDS: { title: string; description: string; button: string; action: () => void }[] = [
    {
      title: "Your Keys",
      description: "Use your keys to enable automations.",
      button: "View keys",
      action: () => setKeysOpen(true),
    },
    {
      title: "API Documentation",
      description: "Explore our API documentation to integrate your account with external services.",
      button: "Open API Docs",
      action: () => toast("API documentation opens in the real app."),
    },
    {
      title: "Zapier Integration",
      description: "Use our AI Connector app on Zapier to integrate your account with over 7,000 apps.",
      button: "Go to Zapier",
      action: () => window.open("https://zapier.com/apps", "_blank", "noopener"),
    },
    {
      title: "Google Sheets Integration",
      description: "Install our AI Connector app to integrate your account with your Google Sheets files.",
      button: "Go to integration",
      action: () => toast("The Google Sheets integration opens in the real app."),
    },
  ];

  return (
    <div>
      <PageHead title="Automate" description="Connect Megaboa to the tools you already use." />

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
        {CARDS.map((card) => (
          <div key={card.title} className="card" style={{ display: "flex", flexDirection: "column" }}>
            <div className="card__title" style={{ margin: 0 }}>{card.title}</div>
            <p className="small muted" style={{ marginTop: ".4rem", flex: 1 }}>{card.description}</p>
            <button
              className={`btn ${card.title === "Your Keys" ? "btn--brand" : "btn--ghost"}`}
              style={{ marginTop: ".9rem" }}
              onClick={card.action}
            >
              {card.button}
            </button>
          </div>
        ))}
      </div>

      {keysOpen && (
        <Overlay onClose={() => setKeysOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Your Keys</h2>
          <p className="small muted">Use your keys to enable automations.</p>

          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>API Key</label>
            <div className="row" style={{ gap: ".5rem" }}>
              <code className="input" style={{ flex: 1, fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis" }}>
                {data?.apiKey ?? "—"}
              </code>
              <CopyButton text={data?.apiKey ?? ""} toastLabel="API key copied" />
            </div>
          </div>

          <div className="field">
            <label>Business ID</label>
            <div className="row" style={{ gap: ".5rem" }}>
              <code className="input" style={{ flex: 1, fontFamily: "monospace" }}>
                {business?.id ?? "—"}
              </code>
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setKeysOpen(false)}>Close</button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
