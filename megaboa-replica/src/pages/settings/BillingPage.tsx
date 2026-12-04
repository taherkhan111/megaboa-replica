import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
      toast("Funds added successfully");
    },
    onError: () => toast("An error occurred. Please try again."),
  });

  const couponMutation = useMutation({
    mutationFn: apiApplyCoupon,
    onSuccess: (state) => {
      setBilling(state);
      setCouponCode("");
      toast("Coupon applied successfully");
    },
    onError: () => toast("The coupon code entered is invalid or has expired."),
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
        toast(`Plan changed to ${plan.name}`);
        navigate("/location-reconciliation");
        return;
      }
      toast(`Plan changed to ${plan.name}`);
    },
  });

  if (isLoading || !data) return <Spinner label="Loading billing…" />;
  const { state, plan } = data;
  const isFreeTier = state.planId === "free";
  const activeTab = tab ?? (isFreeTier ? "free" : "paid");
  const businessLocations = business?.locations.length ?? 0;

  const paidPlans = PLANS.filter((p) => p.id !== "free");
  const shownPlans = activeTab === "free" ? PLANS.filter((p) => p.id === "free") : paidPlans;

  return (
    <div>
      <PageHead
        title={isFreeTier ? "Credits" : "Billing"}
        description={
          isFreeTier
            ? "Credits are used to send messages and keep your 2-way phone number active."
            : "Manage your plan, credits and payment methods."
        }
        actions={
          <button className="btn btn--ghost" onClick={() => setFaqOpen(true)}>FAQ</button>
        }
      />

      {/* Available credits */}
      <div className="card">
        <div className="row row--between wrap" style={{ gap: "1rem" }}>
          <div style={{ minWidth: 260, flex: 1 }}>
            <div className="card__title" style={{ margin: 0 }}>Available Credits</div>
            <div style={{ fontSize: 30, fontWeight: 800, marginTop: ".3rem" }}>
              {state.credits.toLocaleString("en-US")}
              <span className="muted small" style={{ marginLeft: 8, fontWeight: 500 }}>credits</span>
            </div>
            <p className="small muted" style={{ marginTop: ".4rem" }}>
              Each message part (up to 160 characters) costs 1 credit in the US and Canada, 5 credits in the UK and
              Australia, and 10 credits in all other countries. One credit equals $0.01 USD.
            </p>
          </div>
          <button className="btn btn--brand" onClick={() => setAddFundsOpen(true)}>Add funds</button>
        </div>
        {state.coupon && (
          <p className="small" style={{ marginTop: ".8rem", color: "var(--brand-dark)" }}>
            Coupon <b>{state.coupon}</b> applied to your next billing cycle.
          </p>
        )}
      </div>

      {/* Billing portal */}
      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="row row--between wrap" style={{ gap: "1rem" }}>
          <div style={{ minWidth: 260, flex: 1 }}>
            <div className="card__title" style={{ margin: 0 }}>Billing Portal</div>
            <p className="small muted" style={{ marginTop: ".3rem" }}>
              Manage your subscription — payment methods, invoices and plan changes live in the Stripe billing portal.
            </p>
          </div>
          <button className="btn btn--ghost" onClick={() => toast("Billing portal opens in the real app (Stripe).")}>
            Open Billing Portal
          </button>
        </div>
      </div>

      {/* Free / Paid tabs */}
      <div className="tabs" style={{ marginTop: "1.2rem" }}>
        <button className={`tabs__tab ${activeTab === "free" ? "is-active" : ""}`} onClick={() => setTab("free")}>
          Free Plans
        </button>
        <button className={`tabs__tab ${activeTab === "paid" ? "is-active" : ""}`} onClick={() => setTab("paid")}>
          Paid Plans
        </button>
      </div>

      {/* Plans table */}
      <div className="card">
        <div className="card__title">Plans</div>
        <div style={{ overflowX: "auto" }}>
          <table className="ct__table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Location Price</th>
                <th>Monthly SMS</th>
                <th>Monthly Email</th>
                <th>Monthly WhatsApp</th>
                <th>Monthly AI Tokens</th>
                <th>Location Limit</th>
                <th>Free Trial</th>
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
                    <td>{p.price === 0 ? "Free" : `${fmtMoney(p.price)}/mo`}</td>
                    <td>{p.quotas.sms.toLocaleString("en-US")}</td>
                    <td>{p.quotas.email.toLocaleString("en-US")}</td>
                    <td>{p.quotas.whatsapp.toLocaleString("en-US")}</td>
                    <td>{p.quotas.aiTokens.toLocaleString("en-US")}</td>
                    <td>{p.locationLimit}</td>
                    <td>{p.trialDays > 0 ? `${p.trialDays} days` : "No free trial"}</td>
                    <td style={{ textAlign: "right" }}>
                      {active ? (
                        <span className="badge badge--green">Active Plan</span>
                      ) : (
                        <button
                          className="btn btn--ghost btn--sm"
                          disabled={planMutation.isPending}
                          onClick={() => setConfirmPlan(p)}
                        >
                          {p.price > plan.price ? "Upgrade" : "Select Plan"}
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
          Prices are per location, per month. Changing plans applies immediately in this replica; in the real app it
          goes through the billing portal with prorated billing.
        </p>
      </div>

      {/* Coupon */}
      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="card__title">Apply Coupon</div>
        <p className="small muted" style={{ marginBottom: ".7rem" }}>
          Enter your coupon code below to apply it to your account. If the coupon is valid, the corresponding discount
          will be applied to your next billing cycle.
        </p>
        <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
          <input
            className="input"
            style={{ maxWidth: 280 }}
            placeholder="Enter your coupon code..."
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value)}
          />
          <button
            className="btn btn--brand"
            disabled={!couponCode.trim() || couponMutation.isPending}
            onClick={() => couponMutation.mutate(couponCode)}
          >
            {couponMutation.isPending ? "Applying…" : "Apply Coupon"}
          </button>
        </div>
        <p className="small muted" style={{ marginTop: ".6rem" }}>
          Try <b>WELCOME10</b>, <b>SAVE20</b> or <b>MEGABOA50</b>.
        </p>
      </div>

      {/* Add funds dialog */}
      {addFundsOpen && (
        <Overlay onClose={() => setAddFundsOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Add Funds</h2>
          <p className="small muted">
            By completing the checkout below, your account will be topped up with $10, which equals 1,000 credits.
            Each SMS part (up to 160 characters) costs 1 credit in the US and Canada, 5 credits in the UK and
            Australia, and 10 credits in all other countries. Each credit is valued at $0.01 USD.
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "flex-start" }}>
            <input type="checkbox" defaultChecked style={{ marginTop: 3 }} />
            Charge the payment method added in my billing portal.
          </label>
          <div className="row row--between">
            <span className="small muted">Credits: <b>1,000</b></span>
            <div className="row">
              <button className="btn btn--ghost" onClick={() => setAddFundsOpen(false)}>Cancel</button>
              <button
                className="btn btn--brand"
                disabled={fundsMutation.isPending}
                onClick={() => fundsMutation.mutate()}
              >
                {fundsMutation.isPending ? "Processing…" : "Buy credits"}
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {/* Plan confirm dialog */}
      {confirmPlan && (
        <Overlay onClose={() => setConfirmPlan(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{confirmPlan.name} Pricing</h2>
          <p style={{ fontSize: 24, fontWeight: 800 }}>
            {confirmPlan.price === 0 ? "Free" : `${fmtMoney(confirmPlan.price)}`}
            <span className="muted small" style={{ fontWeight: 500, marginLeft: 6 }}>per location / month</span>
          </p>
          <ul className="small muted" style={{ paddingLeft: "1.1rem", lineHeight: 1.9 }}>
            <li>{confirmPlan.quotas.sms.toLocaleString("en-US")} SMS · {confirmPlan.quotas.email.toLocaleString("en-US")} Email · {confirmPlan.quotas.whatsapp.toLocaleString("en-US")} WhatsApp per month</li>
            <li>{confirmPlan.quotas.aiTokens.toLocaleString("en-US")} AI tokens per month</li>
            <li>Up to {confirmPlan.locationLimit} location{confirmPlan.locationLimit > 1 ? "s" : ""}</li>
            <li>{confirmPlan.trialDays > 0 ? `${confirmPlan.trialDays}-day free trial` : "No free trial"}</li>
          </ul>
          {businessLocations > confirmPlan.locationLimit && (
            <p className="small" style={{ color: "var(--ds-danger)" }}>
              You currently have {businessLocations} locations — this plan allows {confirmPlan.locationLimit}. You'll
              need to remove some to stay within the limit.
            </p>
          )}
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setConfirmPlan(null)}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={planMutation.isPending}
              onClick={() => planMutation.mutate(confirmPlan)}
            >
              {planMutation.isPending ? "Switching…" : "Select Plan"}
            </button>
          </div>
        </Overlay>
      )}

      {/* FAQ dialog */}
      {faqOpen && (
        <Overlay onClose={() => setFaqOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>How billing works</h2>
          <p className="small muted">
            You will be billed through the payment method added in your billing portal for your plan subscriptions.
            You can access your billing portal to add or update your payment method, manage your plan subscription,
            track your payments, and download your invoices.
          </p>
          <div style={{ marginTop: ".8rem", display: "grid", gap: ".7rem" }}>
            {[
              ["How to subscribe to a plan", "Open your billing portal, click \"Add payment method\", add a payment method, and click \"Update\". You'll be billed once the free trial ends and your subscription becomes active."],
              ["How to change your payment method", "Open the billing portal, scroll to the \"Payment method\" section, click \"Add payment method\", add the new card, then delete the old one."],
              ["How to cancel your subscription", "Open the billing portal, click \"Cancel subscription\", and confirm. Your subscription stays active until the end of the current billing period."],
              ["How to switch plan", "Open the billing portal, click \"Update subscription\", choose your new plan, adjust the number of locations if needed, then click \"Subscribe and pay\" (prorated billing applies)."],
              ["Adding a New Location", "Open the billing portal, click \"Update subscription\", increase the number of locations, and confirm. The new location is billed prorated."],
              ["How to download your invoices", "Open the billing portal, scroll to \"Invoice history\", click the payment and then \"Download invoice\"."],
            ].map(([q, a]) => (
              <details key={q} className="faq__item">
                <summary><b className="small">{q}</b></summary>
                <p className="small muted" style={{ marginTop: ".35rem" }}>{a}</p>
              </details>
            ))}
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setFaqOpen(false)}>Close</button>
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
