import { useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useActiveBusiness, useAuth } from "../store/auth";
import { useToast } from "./ui";

interface NavItem {
  to: string;
  labelKey: string;
  ready?: boolean;
  /** NavLink `end` flag (exact match) */
  end?: boolean;
}

interface NavGroup {
  titleKey?: string;
  items: NavItem[];
}

const GROUPS: NavGroup[] = [
  { items: [{ to: "/home", labelKey: "nav.home", ready: true }] },
  {
    titleKey: "nav.reputation",
    items: [
      { to: "/reputation/dashboard", labelKey: "nav.performance", ready: true },
      { to: "/reviews", labelKey: "nav.reviews", ready: true },
      { to: "/reputation/link", labelKey: "nav.link", ready: true },
      { to: "/reputation/send", labelKey: "nav.send", ready: true },
      { to: "/reputation/contacts", labelKey: "nav.contacts", ready: true },
      { to: "/reputation/templates", labelKey: "nav.templates", ready: true },
      { to: "/reputation/opt-in", labelKey: "nav.optin", ready: true },
      { to: "/reputation/employees", labelKey: "nav.employees", ready: true },
      { to: "/reputation/leaderboard", labelKey: "nav.leaderboard", ready: true },
    ],
  },
  {
    titleKey: "nav.visibility",
    items: [
      { to: "/visibility/maps-ranking", labelKey: "nav.mapsRanking", ready: true },
      { to: "/visibility/ai-ranking", labelKey: "nav.aiRanking", ready: true },
      { to: "/visibility/profile", labelKey: "nav.profile", ready: true },
      { to: "/visibility/website", labelKey: "nav.website", ready: true },
      { to: "/visibility/widgets", labelKey: "nav.widgets", ready: true },
    ],
  },
  {
    titleKey: "nav.content",
    items: [{ to: "/social", labelKey: "nav.social", ready: true }],
  },
  {
    titleKey: "nav.ai",
    items: [
      { to: "/ai-agent", labelKey: "nav.aiAgent", ready: true, end: true },
      { to: "/ai-agent/seo", labelKey: "nav.seoAgent", ready: true },
      { to: "/ai-agent/social", labelKey: "nav.socialAgent", ready: true },
      { to: "/ai-agent/geo", labelKey: "nav.geoAgent", ready: true },
      { to: "/chat", labelKey: "nav.chat", ready: true },
    ],
  },
  {
    titleKey: "nav.settings",
    items: [{ to: "/settings", labelKey: "nav.settings", ready: true }],
  },
];

export default function AppShell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { session, logout, syncSession } = useAuth();
  const business = useActiveBusiness();

  // Re-validate the bearer session against the API and refresh the business
  // list whenever the shell mounts (page load, return from /choose-business).
  useEffect(() => {
    void syncSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="shell">
      <aside className="shell__sidebar" aria-label={t("nav.menu")}>
        <div className="shell__logo">MEGABOA</div>
        <nav className="shell__nav" aria-label={t("nav.menu")}>
          {GROUPS.map((group, gi) => (
            <div key={gi} className="shell__group">
              {group.titleKey && <div className="shell__groupTitle">{t(group.titleKey)}</div>}
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `shell__link ${isActive ? "is-active" : ""}`}
                >
                  <span>{t(item.labelKey)}</span>
                  {!item.ready && <span className="shell__soon">{t("nav.soon")}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="shell__foot small muted">{t("nav.foot")}</div>
      </aside>

      <div className="shell__main">
        <header className="shell__topbar">
          <button className="shell__biz" onClick={() => navigate("/choose-business")} title={t("nav.switchBusiness")}>
            <span className="shell__bizAvatar">{(business?.name ?? "?").slice(0, 1)}</span>
            <span>
              <b>{business?.name ?? t("nav.noBusiness")}</b>
              <span className="muted small" style={{ display: "block", fontWeight: 400 }}>
                {business?.locations[0] ?? ""}
              </span>
            </span>
            <span className="muted">▾</span>
          </button>

          <div className="row">
            <button className="btn btn--ghost btn--sm" onClick={() => toast(t("nav.noNotifications"))}>
              🔔
            </button>
            <span className="shell__user muted small">{session?.email}</span>
            <button
              className="btn btn--ghost btn--sm"
              onClick={() => {
                logout();
                navigate("/login", { replace: true });
              }}
            >
              {t("nav.logout")}
            </button>
          </div>
        </header>

        <main className="shell__content">
          <Outlet />
        </main>
      </div>

      <style>{`
        .shell { display: flex; min-height: 100vh; }
        .shell__sidebar { width: var(--sidebar-w); background: #fff; border-right: 1px solid var(--ds-main-border); display: flex; flex-direction: column; position: sticky; top: 0; height: 100vh; }
        .shell__logo { font-size: 12px; font-weight: 800; letter-spacing: 0.24em; color: var(--brand-dark); padding: 1.1rem 1.2rem 0.9rem; }
        .shell__nav { flex: 1; overflow-y: auto; padding: 0 0.7rem 1rem; }
        .shell__group { margin-bottom: 0.9rem; }
        .shell__groupTitle { font-size: 10.5px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: var(--ds-primary-20); padding: 0.5rem 0.55rem 0.3rem; }
        .shell__link { display: flex; align-items: center; justify-content: space-between; gap: 0.4rem; padding: 0.42rem 0.55rem; border-radius: var(--ds-corners); font-size: 13.5px; color: var(--ds-primary-50); font-weight: 500; }
        .shell__link:hover { background: var(--ds-primary-5); color: var(--ds-primary); }
        .shell__link.is-active { background: var(--brand-tint); color: var(--brand-dark); font-weight: 700; }
        .shell__soon { font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: .06em; background: var(--ds-primary-5); color: var(--ds-primary-20); border-radius: 999px; padding: 1px 6px; }
        .shell__link.is-active .shell__soon { background: #fff; color: var(--brand-dark); }
        .shell__foot { padding: 0.8rem 1.2rem; border-top: 1px solid var(--ds-main-border); font-size: 11px; }
        .shell__main { flex: 1; display: flex; flex-direction: column; min-width: 0; }
        .shell__topbar { height: 58px; background: #fff; border-bottom: 1px solid var(--ds-main-border); display: flex; align-items: center; justify-content: space-between; padding: 0 1.4rem; position: sticky; top: 0; z-index: 20; }
        .shell__biz { display: flex; align-items: center; gap: 0.6rem; background: none; border: 1px solid var(--ds-main-border); border-radius: 999px; padding: 0.28rem 0.8rem 0.28rem 0.35rem; cursor: pointer; font-size: 13.5px; text-align: left; }
        .shell__biz:hover { background: var(--ds-primary-5); }
        .shell__bizAvatar { width: 28px; height: 28px; border-radius: 50%; background: var(--brand); color: #fff; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; }
        .shell__content { padding: 1.6rem 1.8rem 3rem; max-width: 1200px; width: 100%; margin: 0 auto; }
        @media (max-width: 900px) { .shell__sidebar { display: none; } }
      `}</style>
    </div>
  );
}
