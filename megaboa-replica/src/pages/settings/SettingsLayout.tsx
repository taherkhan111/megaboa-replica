import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../store/auth";
import { useToast } from "../../components/ui";
import { useTranslation } from "react-i18next";

/**
 * Settings shell: sub-navigation side bar (mirrors the real app's
 * subNavigationSideBar) + the active section rendered by the nested route.
 */

const ITEMS: { to: string; labelKey: string; end?: boolean }[] = [
  { to: "/settings/limits", labelKey: "settings.limits" },
  { to: "/settings/locations", labelKey: "settings.locations" },
  { to: "/settings/billing", labelKey: "settings.billing" },
  { to: "/settings/account", labelKey: "settings.account" },
  { to: "/settings/qr-code", labelKey: "settings.qrCode" },
  { to: "/settings/integrations", labelKey: "settings.integrations" },
  { to: "/settings/notifications", labelKey: "settings.notifications" },
  { to: "/settings/history", labelKey: "settings.history" },
  { to: "/settings/automate", labelKey: "settings.automate" },
  { to: "/settings/backup", labelKey: "settings.backup" },
  { to: "/settings/team", labelKey: "settings.team" },
];

export default function SettingsLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const logout = useAuth((s) => s.logout);

  return (
    <div className="stg">
      <aside className="stg__nav" aria-label={t("settings.title")}>
        <div className="stg__navTitle">{t("settings.title")}</div>
        <nav className="stg__links" aria-label={t("settings.title")}>
          {ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `stg__link ${isActive ? "is-active" : ""}`}
            >
              {t(item.labelKey)}
            </NavLink>
          ))}
        </nav>
        <button
          className="stg__link stg__logout"
          onClick={() => {
            logout();
            toast(t("settings.loggedOut"));
            navigate("/login", { replace: true });
          }}
        >
          {t("nav.logout")}
        </button>
      </aside>

      <div className="stg__body">
        <Outlet />
      </div>

      <style>{`
        .stg { display: grid; grid-template-columns: 208px minmax(0, 1fr); gap: 1.4rem; align-items: start; }
        .stg__nav { position: sticky; top: 74px; background: #fff; border: 1px solid var(--ds-main-border); border-radius: var(--ds-radius-lg); padding: .8rem; display: flex; flex-direction: column; gap: .15rem; }
        .stg__navTitle { font-size: 10.5px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: var(--ds-primary-20); padding: .35rem .55rem .5rem; }
        .stg__link { display: block; text-align: left; width: 100%; background: none; border: none; padding: .48rem .6rem; border-radius: var(--ds-corners); font-size: 13.5px; font-weight: 500; color: var(--ds-primary-50); cursor: pointer; }
        .stg__link:hover { background: var(--ds-primary-5); color: var(--ds-primary); }
        .stg__link.is-active { background: var(--brand-tint); color: var(--brand-dark); font-weight: 700; }
        .stg__logout { margin-top: auto; color: var(--ds-danger); }
        .stg__logout:hover { background: rgba(214, 69, 69, .08); color: var(--ds-danger); }
        .stg__body { min-width: 0; }
        @media (max-width: 900px) {
          .stg { grid-template-columns: 1fr; }
          .stg__nav { position: static; flex-direction: row; flex-wrap: wrap; align-items: center; }
          .stg__navTitle { display: none; }
          .stg__link { width: auto; }
          .stg__logout { margin-top: 0; margin-left: auto; }
        }
      `}</style>
    </div>
  );
}
