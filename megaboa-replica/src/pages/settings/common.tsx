import type { ReactNode } from "react";
import { useToast } from "../../components/ui";
import { useTranslation } from "react-i18next";

/* ---------------- shared Settings form primitives ---------------- */

export function Toggle({ label, description, checked, onChange }: {
  label: string; description?: string; checked: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <label className="row row--between lk__toggle" style={{ alignItems: "flex-start" }}>
      <span>
        <b className="small">{label}</b>
        {description && <span className="small muted" style={{ display: "block", fontWeight: 400 }}>{description}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 3 }} />
    </label>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <span className="small muted">{hint}</span>}
    </div>
  );
}

export function SaveBar({ dirty, saving, disabled, onSave, label }: {
  dirty: boolean; saving: boolean; disabled?: boolean; onSave: () => void; label?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
      {dirty && <span className="small muted">{t("common.unsavedChanges")}</span>}
      <button className="btn btn--brand" disabled={!dirty || saving || disabled} onClick={onSave}>
        {saving ? t("common.saving") : (label ?? t("common.saveSettings"))}
      </button>
    </div>
  );
}

/** Page heading used across every Settings screen. */
export function PageHead({ title, description, actions }: {
  title: string; description: string; actions?: ReactNode;
}) {
  return (
    <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
      <div>
        <h1 style={{ fontSize: 26 }}>{title}</h1>
        <p className="muted">{description}</p>
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

/** Tab strip built on the shared .tabs classes. */
export function Tabs<T extends string>({ tabs, value, onChange }: {
  tabs: { id: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <div className="tabs" style={{ marginBottom: "1rem" }}>
      {tabs.map((t) => (
        <button
          key={t.id}
          className={`tabs__tab ${value === t.id ? "is-active" : ""}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Copy-to-clipboard button with a stable label. */
export function CopyButton({ text, label, toastLabel }: { text: string; label?: string; toastLabel?: string }) {
  const toast = useToast();
  const { t } = useTranslation();
  return (
    <button
      className="btn btn--ghost btn--sm"
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        toast(toastLabel ?? t("common.copied"));
      }}
      title={text}
    >
      {label ?? t("common.copy")}
    </button>
  );
}
