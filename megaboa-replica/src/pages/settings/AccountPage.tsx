import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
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
import {
  SUPPORTED_LANGUAGES,
  currentLanguage,
  labelForCode,
  setLanguage,
  type LanguageCode,
} from "../../i18n";

/**
 * Settings → Account: Access (name/language/password), Billing Info
 * (contact + address + business legal sections) and API Key
 * (API Key + Business ID) tabs — strings live in locales/{en,es}/setAccount.json.
 *
 * The Language selector is the app's language switcher: picking one calls
 * i18n.changeLanguage + persists to localStorage instantly (the label is
 * also sent along the next Save so the account record stays in sync).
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
  const { t } = useTranslation();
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
    // The label always mirrors the live UI language (localStorage-driven);
    // the server copy is refreshed whenever the user saves Access.
    setForm({ fullName: data.fullName, language: labelForCode(currentLanguage()), password: "", confirm: "" });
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
      toast(t("setAccount.savedAccount"));
    },
    onError: () => toast(t("setAccount.errAccount")),
  });

  const saveBilling = useMutation({
    mutationFn: () => apiSaveBillingInfo(billing),
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "account"], next);
      toast(t("setAccount.savedBilling"));
    },
    onError: () => toast(t("setAccount.errBilling")),
  });

  const regenerate = useMutation({
    mutationFn: apiRegenerateApiKey,
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "account"], next);
      setRevealed(true);
      toast(t("setAccount.apiKeyRegenerated"));
    },
  });

  if (isLoading || !data) return <Spinner label={t("setAccount.loading")} />;

  // Language is deliberately not part of dirty state: switching applies
  // immediately (i18n + localStorage) and never blocks the Save button.
  const accessDirty = form.fullName !== data.fullName || form.password.length > 0;
  const billingDirty = JSON.stringify(billing) !== JSON.stringify(data.billingInfo ?? EMPTY_BILLING);

  return (
    <div>
      <PageHead title={t("setAccount.accessTitle")} description={t("setAccount.accessDesc")} />

      <Tabs<TabId>
        tabs={[
          { id: "access", label: t("setAccount.tabAccess") },
          { id: "billing", label: t("setAccount.tabBilling") },
          { id: "apiKey", label: t("setAccount.tabApiKey") },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "access" && (
        <div className="card" style={{ maxWidth: 560 }}>
          <div className="card__title">{t("setAccount.accessCard")}</div>

          <div className="field">
            <label>{t("setAccount.fullName")}</label>
            <input
              className="input"
              placeholder={t("setAccount.fullNamePlaceholder")}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>

          <div className="field">
            <label>{t("setAccount.email")}</label>
            <input className="input" value={session?.email ?? ""} disabled />
            <span className="small muted">{t("setAccount.emailHint")}</span>
          </div>

          <div className="field">
            <label>{t("setAccount.password")}</label>
            <input
              className="input"
              type="password"
              placeholder={t("setAccount.passwordPlaceholder")}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>

          <div className="field">
            <label>{t("setAccount.confirmPassword")}</label>
            <input
              className="input"
              type="password"
              placeholder={t("setAccount.confirmPlaceholder")}
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            />
            {form.password && form.confirm && form.password !== form.confirm && (
              <span className="small" style={{ color: "var(--ds-danger)" }}>
                {t("setAccount.passwordMismatch")}
              </span>
            )}
          </div>

          <div className="field">
            <label>{t("setAccount.language")}</label>
            <select
              className="select"
              value={currentLanguage()}
              onChange={(e) => {
                const code = e.target.value as LanguageCode;
                setForm({ ...form, language: labelForCode(code) });
                void setLanguage(code);
              }}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
            <span className="small muted">{t("setAccount.languageHint")}</span>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            {accessDirty && <span className="small muted">{t("common.unsavedChanges")}</span>}
            <button
              className="btn btn--brand"
              disabled={!accessDirty || saveAccess.isPending}
              onClick={() => saveAccess.mutate()}
            >
              {saveAccess.isPending ? t("common.saving") : t("common.saveSettings")}
            </button>
          </div>
        </div>
      )}

      {tab === "billing" && (
        <div style={{ display: "grid", gap: "1rem", maxWidth: 640 }}>
          <div className="card">
            <div className="card__title">{t("setAccount.contactInfo")}</div>
            <div className="field">
              <label>{t("setAccount.email")}</label>
              <input
                className="input"
                value={billing.email}
                onChange={(e) => setBilling({ ...billing, email: e.target.value })}
              />
            </div>
          </div>

          <div className="card">
            <div className="card__title">{t("setAccount.addressInfo")}</div>
            <div className="field">
              <label>{t("setAccount.addressLine1")}</label>
              <input
                className="input"
                value={billing.line1}
                onChange={(e) => setBilling({ ...billing, line1: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("setAccount.addressLine2")}</label>
              <input
                className="input"
                value={billing.line2}
                onChange={(e) => setBilling({ ...billing, line2: e.target.value })}
              />
            </div>
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div className="field">
                <label>{t("setAccount.city")}</label>
                <input
                  className="input"
                  value={billing.city}
                  onChange={(e) => setBilling({ ...billing, city: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t("setAccount.state")}</label>
                <input
                  className="input"
                  value={billing.state}
                  onChange={(e) => setBilling({ ...billing, state: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t("setAccount.postalCode")}</label>
                <input
                  className="input"
                  value={billing.postalCode}
                  onChange={(e) => setBilling({ ...billing, postalCode: e.target.value })}
                />
              </div>
              <div className="field">
                <label>{t("setAccount.country")}</label>
                <input
                  className="input"
                  value={billing.country}
                  onChange={(e) => setBilling({ ...billing, country: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card__title">{t("setAccount.legalInfo")}</div>
            <label className="row small" style={{ gap: ".5rem", alignItems: "center", marginBottom: ".7rem" }}>
              <input
                type="checkbox"
                checked={billing.isBusiness}
                onChange={(e) => setBilling({ ...billing, isBusiness: e.target.checked })}
              />
              {t("setAccount.isBusiness")}
            </label>
            <div className="field">
              <label>{t("setAccount.legalName")}</label>
              <input
                className="input"
                value={billing.legalName}
                onChange={(e) => setBilling({ ...billing, legalName: e.target.value })}
              />
            </div>
            <div className="field">
              <label>{t("setAccount.taxId")}</label>
              <input
                className="input"
                value={billing.taxId}
                onChange={(e) => setBilling({ ...billing, taxId: e.target.value })}
              />
            </div>
          </div>

          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            {billingDirty && <span className="small muted">{t("common.unsavedChanges")}</span>}
            <button
              className="btn btn--brand"
              disabled={!billingDirty || saveBilling.isPending}
              onClick={() => saveBilling.mutate()}
            >
              {saveBilling.isPending ? t("common.saving") : t("common.saveSettings")}
            </button>
          </div>
        </div>
      )}

      {tab === "apiKey" && (
        <div style={{ display: "grid", gap: "1rem", maxWidth: 640 }}>
          <div className="card">
            <div className="card__title">{t("setAccount.tabApiKey")}</div>
            <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
              <code
                className="input"
                style={{ flex: 1, minWidth: 260, fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis" }}
              >
                {revealed ? data.apiKey : "mb_live_sk_••••••••••••••••••••••••••••"}
              </code>
              <button className="btn btn--ghost" onClick={() => setRevealed(!revealed)}>
                {revealed ? t("common.hide") : t("setAccount.reveal")}
              </button>
              <CopyButton text={data.apiKey} toastLabel={t("setAccount.apiKeyCopied")} />
              <button
                className="btn btn--ghost"
                disabled={regenerate.isPending}
                onClick={() => regenerate.mutate()}
              >
                {regenerate.isPending ? t("setAccount.regenerating") : t("setAccount.regenerate")}
              </button>
            </div>
            <p className="small muted" style={{ marginTop: ".7rem" }}>
              {t("setAccount.apiKeyHelp")}
            </p>
          </div>

          <div className="card">
            <div className="card__title">{t("setAccount.businessId")}</div>
            <div className="row" style={{ gap: ".6rem", flexWrap: "wrap" }}>
              <code className="input" style={{ flex: 1, minWidth: 260, fontFamily: "monospace" }}>
                {business?.id ?? "—"}
              </code>
              <CopyButton text={business?.id ?? ""} toastLabel={t("setAccount.businessIdCopied")} />
            </div>
          </div>

          <div className="card">
            <div className="card__title">{t("setAccount.apiDoc")}</div>
            <p className="small muted" style={{ marginBottom: ".7rem" }}>
              {t("setAccount.apiDocHelp")}
            </p>
            <button
              className="btn btn--ghost"
              onClick={() => toast(t("setAccount.apiDocToast"))}
            >
              {t("setAccount.apiDocButton")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
