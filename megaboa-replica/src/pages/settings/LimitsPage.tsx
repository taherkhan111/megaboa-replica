import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { apiGetLimits } from "../../lib/settingsApi";
import type { MonthlyUsage, PlanDef } from "../../types";
import { PageHead } from "./common";
import { Spinner } from "../../components/ui";

/**
 * Settings → Limits: four monthly quota cards with a progress meter,
 * "resets on the 1st" info, and the Track Your Usage alert that links
 * to History. Quotas come from the active plan; usage is per business.
 */

const CARDS: {
  key: keyof MonthlyUsage;
  titleKey: string;
  leftKey: string;
  usedKey: string;
  infoKey: string;
}[] = [
  { key: "sms", titleKey: "setLimits.smsTitle", leftKey: "setLimits.smsLeft", usedKey: "setLimits.sent", infoKey: "setLimits.resetsInfo" },
  { key: "email", titleKey: "setLimits.emailTitle", leftKey: "setLimits.emailLeft", usedKey: "setLimits.sent", infoKey: "setLimits.resetsInfo" },
  { key: "whatsapp", titleKey: "setLimits.whatsappTitle", leftKey: "setLimits.whatsappLeft", usedKey: "setLimits.sent", infoKey: "setLimits.resetsInfo" },
  { key: "aiTokens", titleKey: "setLimits.aiTitle", leftKey: "setLimits.aiLeft", usedKey: "setLimits.used", infoKey: "setLimits.resetsInfo" },
];

function quotaFor(plan: PlanDef, key: keyof MonthlyUsage): number {
  if (key === "aiTokens") return plan.quotas.aiTokens;
  return plan.quotas[key];
}

function format(n: number): string {
  return n.toLocaleString("en-US");
}

export default function LimitsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["settings", "limits"], queryFn: apiGetLimits });

  if (isLoading || !data) return <Spinner label={t("setLimits.loading")} />;

  const { usage, plan } = data;

  return (
    <div>
      <PageHead title={t("setLimits.title")} description={t("setLimits.desc", { plan: plan.name })} />

      <div className="grid grid--2" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        {CARDS.map((card) => {
          const quota = quotaFor(plan, card.key);
          const used = usage[card.key];
          const left = Math.max(0, quota - used);
          const percent = quota === 0 ? 0 : Math.min(100, Math.round((used / quota) * 100));
          const tone = percent >= 90 ? "var(--ds-danger)" : percent >= 70 ? "var(--ds-warning)" : "var(--brand)";
          return (
            <div className="card" key={card.key}>
              <div className="row row--between">
                <div className="card__title" style={{ margin: 0 }}>{t(card.titleKey)}</div>
                <span className={`badge ${percent >= 90 ? "badge--red" : percent >= 70 ? "badge--brand" : "badge--green"}`}>
                  {percent}%
                </span>
              </div>

              <div style={{ margin: ".8rem 0 .35rem" }}>
                <span style={{ fontSize: 26, fontWeight: 800 }}>{format(left)}</span>
                <span className="muted small" style={{ marginLeft: 6 }}>{t(card.leftKey)}</span>
              </div>

              <div className="lm__track">
                <div className="lm__fill" style={{ width: `${percent}%`, background: tone }} />
              </div>

              <div className="row row--between small muted" style={{ marginTop: ".4rem" }}>
                <span>{t("setLimits.monthlyUsage")} · {format(used)} {t(card.usedKey)}</span>
                <span>{t("setLimits.provided")} {format(quota)}</span>
              </div>

              <p className="small muted" style={{ marginTop: ".7rem" }}>{t(card.infoKey)}</p>
            </div>
          );
        })}
      </div>

      <div className="card" style={{ marginTop: "1rem", display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div className="card__title" style={{ margin: 0 }}>{t("setLimits.trackTitle")}</div>
          <p className="small muted" style={{ marginTop: ".3rem" }}>
            {t("setLimits.trackDesc")}
          </p>
        </div>
        <button className="btn btn--brand" onClick={() => navigate("/settings/history")}>{t("setLimits.goHistory")}</button>
      </div>

      <style>{`
        .lm__track { height: 9px; background: var(--ds-primary-5); border-radius: 999px; overflow: hidden; }
        .lm__fill { height: 100%; border-radius: 999px; transition: width .3s ease; }
      `}</style>
    </div>
  );
}
