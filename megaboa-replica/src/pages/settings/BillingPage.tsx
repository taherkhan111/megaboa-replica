import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  PLANS,
  apiAddFunds,
  apiApplyCoupon,
  apiGetBilling,
  apiSelectPlan,
  planFor,
} from "../../lib/settingsApi";
import type { PlanDef, PlanId } from "../../types";
import { useActiveBusiness } from "../../store/auth";
import { Overlay } from "../ContactsPage";
import { Spinner, useToast } from "../../components/ui";
import { PageHead } from "./common";

/**
 * Settings → Billing: available credits + add funds, billing portal,
 * the plan table (real Gold/Silver/Bronze quotas), coupon form and the
 * "How billing works" FAQ. Free-plan businesses see the Credits header
 * and Free/Paid tabs, mirroring the real billing tiers.
 */

const fmtMoney = (n: number) => `$${n.toFixed(2)}`;

export default function BillingPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const business = useActiveBusiness();
  const { data, isLoading } = useQuery({ queryKey: ["settings", "billing"], queryFn: apiGetBilling });

  const [tab, setTab] = useState<"free" | "paid" | null>(null);
  const [addFundsOpen, setAddFundsOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [confirmPlan, setConfirmPlan] = useState<PlanDef | null>(null);

  const setBilling = (state: { planId: PlanId; credits: number; coupon: string | null }) => {
    queryClient.cancelQueries({ queryKey: ["settings", "billing"] });
    queryClient.setQueryData(["settings", "billing"], { state, plan: planFor(state.planId) });
  };

  const fundsMutation = useMutation({
    mutationFn: apiAddFunds,
    onSuccess: (state) => {
      setBilling(state);
      setAddFundsOpen(false);
      toast(t("setBilling.fundsAdded"));
    },
    onError: () => toast(t("setBilling.errFunds")),
  });

  const couponMutation = useMutation({
    mutationFn: apiApplyCoupon,
    onSuccess: (state) => {
      setBilling(state);
      setCouponCode("");
      toast(t("setBilling.couponApplied"));
    },
    onError: () => toast(t("setBilling.couponInvalid")),
  });

  const planMutation = useMutation({
    mutationFn: async (plan: PlanDef) => {
      const state = await apiSelectPlan(plan.id);
      return { state, plan };
    },
    onSuccess: ({ state, plan }) => {
      setBilling(state);
      setConfirmPlan(null);
      // Over the new plan's location limit → reconciliation screen.
      if ((business?.locations.length ?? 0) > plan.locationLimit) {
        toast(t("setBilling.planChanged", { name: plan.name }));
        navigate("/location-reconciliation");
        return;
      }
      toast(t("setBilling.planChanged", { name: plan.name }));
    },
  });

  if (isLoading || !data) return <Spinner label={t("setBilling.loading")} />;
  const { state, plan } = data;
  const isFreeTier = state.planId === "free";
  const activeTab = tab ?? (isFreeTier ? "free" : "paid");
  const businessLocations = business?.locations.length ?? 0;

  const paidPlans = PLANS.filter((p) => p.id !== "free");
  const shownPlans = activeTab === "free" ? PLANS.filter((p) => p.id === "free") : paidPlans;

  return (
    <div>
      <PageHead
        title={isFreeTier ? t("setBilling.titleCredits") : t("setBilling.titleBilling")}
        description={
          isFreeTier
            ? t("setBilling.descFree")
            : t("setBilling.descPaid")
        }
        actions={
          <button className="btn btn--ghost" onClick={() => setFaqOpen(true)}>{t("setBilling.faqButton")}</button>
        }
      />

      {/* Available credits */}
      <div className="card">
        <div className="row row--between wrap" style={{ gap: "1rem" }}>
          <div style={{ minWidth: 260, flex: 1 }}>
            <div className="card__title" style={{ margin: 0 }}>{t("setBilling.creditsCard")}</div>
            <div style={{ fontSize: 30, fontWeight: 800, marginTop: ".3rem" }}>
              {state.credits.toLocaleString("en-US")}
              <span className="muted small" style={{ marginLeft: 8, fontWeight: 500 }}>{t("setBilling.creditsUnit")}</span>
            </div>
            <p className="small muted" style={{ marginTop: ".4rem" }}>
              {t("setBilling.creditsHelp")}
            </p>
          </div>
          <button className="btn btn--brand" onClick={() => setAddFundsOpen(true)}>{t("setBilling.addFunds")}</button>
        </div>
        {state.coupon && (
          <p className="small" style={{ marginTop: ".8rem", color: "var(--brand-dark)" }}>
            {t("setBilling.couponAppliedPre")} <b>{state.coupon}</b> {t("setBilling.couponAppliedPost")}
          </p>
        )}
      </div>

      {/* Billing portal */}
      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="row row--between wrap" style={{ gap: "1rem" }}>
          <div style={{ minWidth: 260, flex: 1 }}>
            <div className="card__title" style={{ margin: 0 }}>{t("setBilling.portalCard")}</div>
            <p className="small muted" style={{ marginTop: ".3rem" }}>
              {t("setBilling.portalDesc")}
            </p>
          </div>
          <button className="btn btn--ghost" onClick={() => toast(t("setBilling.portalToast"))}>
            {t("setBilling.portalOpen")}
          </button>
        </div>
      </div>

      {/* Free / Paid tabs */}
      <div className="tabs" style={{ marginTop: "1.2rem" }}>
        <button className={`tabs__tab ${activeTab === "free" ? "is-active" : ""}`} onClick={() => setTab("free")}>
          {t("setBilling.tabFree")}
        </button>
        <button className={`tabs__tab ${activeTab === "paid" ? "is-active" : ""}`} onClick={() => setTab("paid")}>
          {t("setBilling.tabPaid")}
        </button>
      </div>

      {/* Plans table */}
      <div className="card">
        <div className="card__title">{t("setBilling.plansCard")}</div>
        <div style={{ overflowX: "auto" }}>
          <table className="ct__table">
            <thead>
              <tr>
                <th>{t("common.name")}</th>
                <th>{t("setBilling.thLocationPrice")}</th>
                <th>{t("setBilling.thMonthlySms")}</th>
                <th>{t("setBilling.thMonthlyEmail")}</th>
                <th>{t("setBilling.thMonthlyWhatsapp")}</th>
                <th>{t("setBilling.thMonthlyAi")}</th>
                <th>{t("setBilling.thLocationLimit")}</th>
                <th>{t("setBilling.thFreeTrial")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shownPlans.map((p) => {
                const active = p.id === state.planId;
                return (
                  <tr key={p.id}>
                    <td>
                      <span className="row" style={{ gap: ".5rem" }}>
                        <span style={{ width: 10, height: 10, borderRadius: "50%", background: p.color, display: "inline-block" }} />
                        <b>{p.name}</b>
                      </span>
                    </td>
                    <td>{p.price === 0 ? t("setBilling.free") : `${fmtMoney(p.price)}${t("setBilling.perMonth")}`}</td>
                    <td>{p.quotas.sms.toLocaleString("en-US")}</td>
                    <td>{p.quotas.email.toLocaleString("en-US")}</td>
                    <td>{p.quotas.whatsapp.toLocaleString("en-US")}</td>
                    <td>{p.quotas.aiTokens.toLocaleString("en-US")}</td>
                    <td>{p.locationLimit}</td>
                    <td>{p.trialDays > 0 ? t("setBilling.days", { count: p.trialDays }) : t("setBilling.noTrial")}</td>
                    <td style={{ textAlign: "right" }}>
                      {active ? (
                        <span className="badge badge--green">{t("setBilling.activePlan")}</span>
                      ) : (
                        <button
                          className="btn btn--ghost btn--sm"
                          disabled={planMutation.isPending}
                          onClick={() => setConfirmPlan(p)}
                        >
                          {p.price > plan.price ? t("setBilling.upgrade") : t("setBilling.selectPlan")}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="small muted" style={{ marginTop: ".7rem" }}>
          {t("setBilling.plansFootnote")}
        </p>
      </div>

      {/* Coupon */}
      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="card__title">{t("setBilling.couponCard")}</div>
        <p className="small muted" style={{ marginBottom: ".7rem" }}>
          {t("setBilling.couponDesc")}
        </p>
        <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
          <input
            className="input"
            style={{ maxWidth: 280 }}
            placeholder={t("setBilling.couponPlaceholder")}
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
          />
          <button
            className="btn btn--brand"
            disabled={!couponCode.trim() || couponMutation.isPending}
            onClick={() => couponMutation.mutate(couponCode)}
          >
            {couponMutation.isPending ? t("setBilling.couponApplying") : t("setBilling.couponApply")}
          </button>
        </div>
        <p className="small muted" style={{ marginTop: ".6rem" }}>
          {t("setBilling.tryCodes")} <b>WELCOME10</b>, <b>SAVE20</b> {t("setBilling.orCode")} <b>MEGABOA50</b>.
        </p>
      </div>

      {/* Add funds dialog */}
      {addFundsOpen && (
        <Overlay onClose={() => setAddFundsOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setBilling.addFundsTitle")}</h2>
          <p className="small muted">
            {t("setBilling.addFundsBody")}
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "flex-start" }}>
            <input type="checkbox" defaultChecked style={{ marginTop: 3 }} />
            {t("setBilling.chargeMethod")}
          </label>
          <div className="row row--between">
            <span className="small muted">{t("setBilling.creditsLabel")} <b>1,000</b></span>
            <div className="row">
              <button className="btn btn--ghost" onClick={() => setAddFundsOpen(false)}>{t("common.cancel")}</button>
              <button
                className="btn btn--brand"
                disabled={fundsMutation.isPending}
                onClick={() => fundsMutation.mutate()}
              >
                {fundsMutation.isPending ? t("setBilling.processing") : t("setBilling.buyCredits")}
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {/* Plan confirm dialog */}
      {confirmPlan && (
        <Overlay onClose={() => setConfirmPlan(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setBilling.planPricing", { name: confirmPlan.name })}</h2>
          <p style={{ fontSize: 24, fontWeight: 800 }}>
            {confirmPlan.price === 0 ? t("setBilling.free") : `${fmtMoney(confirmPlan.price)}`}
            <span className="muted small" style={{ fontWeight: 500, marginLeft: 6 }}>{t("setBilling.perLocationMonth")}</span>
          </p>
          <ul className="small muted" style={{ paddingLeft: "1.1rem", lineHeight: 1.9 }}>
            <li>{t("setBilling.listChannels", { sms: confirmPlan.quotas.sms.toLocaleString("en-US"), email: confirmPlan.quotas.email.toLocaleString("en-US"), whatsapp: confirmPlan.quotas.whatsapp.toLocaleString("en-US") })}</li>
            <li>{t("setBilling.listAi", { tokens: confirmPlan.quotas.aiTokens.toLocaleString("en-US") })}</li>
            <li>{t("setBilling.listLocations", { count: confirmPlan.locationLimit })}</li>
            <li>{confirmPlan.trialDays > 0 ? t("setBilling.trialDays", { count: confirmPlan.trialDays }) : t("setBilling.noTrial")}</li>
          </ul>
          {businessLocations > confirmPlan.locationLimit && (
            <p className="small" style={{ color: "var(--ds-danger)" }}>
              {t("setBilling.overLimit", { current: businessLocations, allowed: confirmPlan.locationLimit })}
            </p>
          )}
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setConfirmPlan(null)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={planMutation.isPending}
              onClick={() => planMutation.mutate(confirmPlan)}
            >
              {planMutation.isPending ? t("setBilling.switching") : t("setBilling.selectPlan")}
            </button>
          </div>
        </Overlay>
      )}

      {/* FAQ dialog */}
      {faqOpen && (
        <Overlay onClose={() => setFaqOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setBilling.faqTitle")}</h2>
          <p className="small muted">
            {t("setBilling.faqIntro")}
          </p>
          <div style={{ marginTop: ".8rem", display: "grid", gap: ".7rem" }}>
            {[
              ["setBilling.faqSubscribeQ", "setBilling.faqSubscribeA"],
              ["setBilling.faqPaymentMethodQ", "setBilling.faqPaymentMethodA"],
              ["setBilling.faqCancelQ", "setBilling.faqCancelA"],
              ["setBilling.faqSwitchQ", "setBilling.faqSwitchA"],
              ["setBilling.faqAddLocationQ", "setBilling.faqAddLocationA"],
              ["setBilling.faqInvoicesQ", "setBilling.faqInvoicesA"],
            ].map(([q, a]) => (
              <details key={q} className="faq__item">
                <summary><b className="small">{t(q)}</b></summary>
                <p className="small muted" style={{ marginTop: ".35rem" }}>{t(a)}</p>
              </details>
            ))}
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setFaqOpen(false)}>{t("common.close")}</button>
          </div>
        </Overlay>
      )}

      <style>{`
        .faq__item { border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: .55rem .7rem; cursor: pointer; }
        .faq__item summary { list-style: none; }
        .faq__item summary::-webkit-details-marker { display: none; }
        .faq__item summary::after { content: "+"; float: right; color: var(--ds-primary-20); font-weight: 700; }
        .faq__item[open] summary::after { content: "–"; }
      `}</style>
    </div>
  );
}
