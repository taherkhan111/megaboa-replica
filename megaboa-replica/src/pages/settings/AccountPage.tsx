import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiGetAccount,
  apiRegenerateApiKey,
  apiSaveAccount,
  apiSaveBillingInfo,
} from "../../lib/settingsApi";
import type { BillingInfo } from "../../types";
import { useAuth, useActiveBusiness } from "../../store/auth";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, Tabs, CopyButton } from "./common";

/**
 * Settings → Account: Access (name/language/password), Billing Info
 * (contact + address + business legal sections) and API Key
 * (API Key + Business ID) tabs — real copy from the settings namespace.
 */

type TabId = "access" | "billing" | "apiKey";

const EMPTY_BILLING: BillingInfo = {
  email: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "",
  isBusiness: false,
  legalName: "",
  taxId: "",
};

export default function AccountPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const session = useAuth((s) => s.session);
  const business = useActiveBusiness();

  const [tab, setTab] = useState<TabId>("access");

  const { data, isLoading } = useQuery({ queryKey: ["settings", "account"], queryFn: apiGetAccount });

  const [form, setForm] = useState<{ fullName: string; language: string; password: string; confirm: string }>({
    fullName: "",
    language: "English",
    password: "",
    confirm: "",
  });
  const [billing, setBilling] = useState<BillingInfo>(EMPTY_BILLING);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!data) return;
    setForm({ fullName: data.fullName, language: data.language, password: "", confirm: "" });
    setBilling(data.billingInfo ?? EMPTY_BILLING);
  }, [data]);

  const saveAccess = useMutation({
    mutationFn: () => {
      if (form.password && form.password !== form.confirm) {
        return Promise.reject(new Error("mismatch"));
      }
      return apiSaveAccount({ fullName: form.fullName, language: form.language });
    },
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "account"], next);
      toast("Account updated successfully");
    },
    onError: () => toast("An error occurred while updating account"),
  });

  const saveBilling = useMutation({
    mutationFn: () => apiSaveBillingInfo(billing),
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "account"], next);
      toast("Billing information updated successfully");
    },
    onError: () => toast("An error occurred while updating billing information"),
  });

  const regenerate = useMutation({
    mutationFn: apiRegenerateApiKey,
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "account"], next);
      setRevealed(true);
      toast("API key regenerated");
    },
  });

  if (isLoading || !data) return <Spinner label="Loading account…" />;

  const accessDirty =
    form.fullName !== data.fullName ||
    form.language !== data.language ||
    form.password.length > 0;
  const billingDirty = JSON.stringify(billing) !== JSON.stringify(data.billingInfo ?? EMPTY_BILLING);

  return (
    <div>
      <PageHead title="Account" description="Manage your access credentials, billing information and API keys." />

      <Tabs<TabId>
        tabs={[
          { id: "access", label: "Access" },
          { id: "billing", label: "Billing Info" },
          { id: "apiKey", label: "API Key" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "access" && (
        <div className="card" style={{ maxWidth: 560 }}>
          <div className="card__title">Access</div>

          <div className="field">
            <label>Full Name</label>
            <input
              className="input"
              placeholder="Enter your full name..."
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>

          <div className="field">
            <label>Email</label>
            <input className="input" value={session?.email ?? ""} disabled />
            <span className="small muted">Email address can’t be edited at the moment</span>
          </div>

          <div className="field">
            <label>Password</label>
            <input
              className="input"
              type="password"
              placeholder="New Password..."
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          <div className="field">
            <label>Confirm Password</label>
            <input
              className="input"
              type="password"
              placeholder="Confirm New Password..."
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            />
            {form.password && form.confirm && form.password !== form.confirm && (
              <span className="small" style={{ color: "var(--ds-danger)" }}>Passwords do not match</span>
            )}
          </div>

          <div className="field">
            <label>Language</label>
            <select
              className="select"
              value={form.language}
              onChange={(e) => setForm({ ...form, language: e.target.value })}
            >
              <option>English</option>
              <option>Spanish</option>
              <option>French</option>
              <option>German</option>
              <option>Italian</option>
            </select>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            {accessDirty && <span className="small muted">Unsaved changes</span>}
            <button
              className="btn btn--brand"
              disabled={!accessDirty || saveAccess.isPending}
              onClick={() => saveAccess.mutate()}
            >
              {saveAccess.isPending ? "Saving…" : "Save settings"}
            </button>
          </div>
        </div>
      )}

      {tab === "billing" && (
        <div style={{ display: "grid", gap: "1rem", maxWidth: 640 }}>
          <div className="card">
            <div className="card__title">Contact Information</div>
            <div className="field">
              <label>Email</label>
              <input
                className="input"
                value={billing.email}
                onChange={(e) => setBilling({ ...billing, email: e.target.value })}
              />
            </div>
          </div>

          <div className="card">
            <div className="card__title">Address Information</div>
            <div className="field">
              <label>Address Line 1</label>
              <input
                className="input"
                value={billing.line1}
                onChange={(e) => setBilling({ ...billing, line1: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Address Line 2</label>
              <input
                className="input"
                value={billing.line2}
                onChange={(e) => setBilling({ ...billing, line2: e.target.value })}
              />
            </div>
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="field">
                <label>City</label>
                <input
                  className="input"
                  value={billing.city}
                  onChange={(e) => setBilling({ ...billing, city: e.target.value })}
                />
              </div>
              <div className="field">
                <label>State/Province</label>
                <input
                  className="input"
                  value={billing.state}
                  onChange={(e) => setBilling({ ...billing, state: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Postal Code</label>
                <input
                  className="input"
                  value={billing.postalCode}
                  onChange={(e) => setBilling({ ...billing, postalCode: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Country</label>
                <input
                  className="input"
                  value={billing.country}
                  onChange={(e) => setBilling({ ...billing, country: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card__title">Business Legal Information</div>
            <label className="row small" style={{ gap: ".5rem", alignItems: "center", marginBottom: ".7rem" }}>
              <input
                type="checkbox"
                checked={billing.isBusiness}
                onChange={(e) => setBilling({ ...billing, isBusiness: e.target.checked })}
              />
              Are you a business?
            </label>
            <div className="field">
              <label>Legal Name</label>
              <input
                className="input"
                value={billing.legalName}
                onChange={(e) => setBilling({ ...billing, legalName: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Tax ID</label>
              <input
                className="input"
                value={billing.taxId}
                onChange={(e) => setBilling({ ...billing, taxId: e.target.value })}
              />
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            {billingDirty && <span className="small muted">Unsaved changes</span>}
            <button
              className="btn btn--brand"
              disabled={!billingDirty || saveBilling.isPending}
              onClick={() => saveBilling.mutate()}
            >
              {saveBilling.isPending ? "Saving…" : "Save settings"}
            </button>
          </div>
        </div>
      )}

      {tab === "apiKey" && (
        <div style={{ display: "grid", gap: "1rem", maxWidth: 640 }}>
          <div className="card">
            <div className="card__title">API Key</div>
            <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
              <code
                className="input"
                style={{ flex: 1, minWidth: 260, fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis" }}
              >
                {revealed ? data.apiKey : "mb_live_sk_••••••••••••••••••••••••••••"}
              </code>
              <button className="btn btn--ghost" onClick={() => setRevealed(!revealed)}>
                {revealed ? "Hide" : "Reveal"}
              </button>
              <CopyButton text={data.apiKey} toastLabel="API key copied" />
              <button
                className="btn btn--ghost"
                disabled={regenerate.isPending}
                onClick={() => regenerate.mutate()}
              >
                {regenerate.isPending ? "Regenerating…" : "Regenerate"}
              </button>
            </div>
            <p className="small muted" style={{ marginTop: ".7rem" }}>
              Use this key to authenticate requests against the Megaboa API from your own services.
            </p>
          </div>

          <div className="card">
            <div className="card__title">Business ID</div>
            <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
              <code className="input" style={{ flex: 1, minWidth: 260, fontFamily: "monospace" }}>
                {business?.id ?? "—"}
              </code>
              <CopyButton text={business?.id ?? ""} toastLabel="Business ID copied" />
            </div>
          </div>

          <div className="card">
            <div className="card__title">API Documentation</div>
            <p className="small muted" style={{ marginBottom: ".7rem" }}>
              Explore our API documentation to integrate your account with external services.
            </p>
            <button
              className="btn btn--ghost"
              onClick={() => toast("API documentation opens in the real app.")}
            >
              Go to API Doc.
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
