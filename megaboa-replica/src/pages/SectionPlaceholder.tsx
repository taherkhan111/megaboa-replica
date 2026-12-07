import { useTranslation } from "react-i18next";

interface Props {
  title: string;
  phase: string;
  description: string;
}

/**
 * Shown for routes whose screens are planned for a later phase.
 * Descriptions come from the Megaboa feature analysis.
 */
export default function SectionPlaceholder({ title, phase, description }: Props) {
  const { t } = useTranslation();
  return (
    <div>
      <div className="row row--between" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{title}</h1>
          <p className="muted">{description}</p>
        </div>
        <span className="badge badge--brand">{phase}</span>
      </div>

      <div className="card" style={{ padding: "3.5rem 1.5rem", textAlign: "center" }}>
        <div style={{ fontSize: 34, marginBottom: "0.5rem" }}>🚧</div>
        <b>{t("section.comingIn", { title, phase })}</b>
        <p className="muted small" style={{ marginTop: "0.4rem", maxWidth: 480, marginInline: "auto" }}>
          {t("section.routeReadyDesc")}
        </p>
      </div>
    </div>
  );
}
