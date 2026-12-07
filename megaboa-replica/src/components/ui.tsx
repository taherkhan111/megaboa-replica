import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";

/* ---------------- Toast ---------------- */

const ToastContext = createContext<(message: string) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const show = useCallback((msg: string) => {
    setMessage(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 2600);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message && <div className="toast">{message}</div>}
    </ToastContext.Provider>
  );
}

/* ---------------- Stars ---------------- */

export function Stars({ rating, max = 5 }: { rating: number; max?: number }) {
  const { t } = useTranslation();
  const normalized = max === 10 ? Math.round(rating / 2) : rating;
  return (
    <span className="stars" aria-label={t("common.starsAria", { rating, max })}>
      {"★".repeat(normalized)}
      <span className="stars--muted">{"★".repeat(Math.max(0, 5 - normalized))}</span>
    </span>
  );
}

/* ---------------- Avatar ---------------- */

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div
      style={{
        width: 38,
        height: 38,
        borderRadius: "50%",
        background: "var(--brand-tint)",
        color: "var(--brand-dark)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: 14,
        flexShrink: 0,
      }}
    >
      {initials || "?"}
    </div>
  );
}

/* ---------------- Spinner ---------------- */

export function Spinner({ label }: { label?: string }) {
  const { t } = useTranslation();
  return (
    <div className="row" style={{ justifyContent: "center", padding: "2.5rem 0", color: "var(--ds-primary-50)" }}>
      <span
        style={{
          width: 16,
          height: 16,
          border: "2px solid var(--ds-primary-10)",
          borderTopColor: "var(--brand)",
          borderRadius: "50%",
          display: "inline-block",
          animation: "spin 0.7s linear infinite",
        }}
      />
      <span className="small">{label ?? t("common.loading")}</span>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  );
}
