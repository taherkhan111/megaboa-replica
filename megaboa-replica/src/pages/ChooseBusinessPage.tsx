import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../store/auth";

export default function ChooseBusinessPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { businesses, selectBusiness, addBusiness, session, logout } = useAuth();

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [googleAccount, setGoogleAccount] = useState(session?.email ?? "");
  const [cities, setCities] = useState<string[]>([]);
  const [cityInput, setCityInput] = useState("");
  const [error, setError] = useState("");

  function addCity() {
    const city = cityInput.trim();
    if (!city || cities.includes(city)) return;
    setCities((prev) => [...prev, city]);
    setCityInput("");
  }

  async function submitAdd(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) return setError(t("onboarding.enterBusinessName"));
    if (cities.length === 0) return setError(t("onboarding.selectLocationError"));
    const fullName = name.trim();
    try {
      const id = await addBusiness(
        fullName,
        googleAccount,
        cities.map((c) => `${fullName} — ${c}`),
        category.trim() || undefined,
      );
      selectBusiness(id);
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("onboarding.somethingWentWrong"));
    }
  }

  return (
    <div className="choose">
      <div className="choose__inner">
        <div className="onb__brand">MEGABOA</div>
        <h1>{t("onboarding.selectBusinessTitle")}</h1>
        <p className="muted">{t("onboarding.selectBusinessDesc")}</p>

        <div className="choose__grid">
          {businesses.map((b) => (
            <button
              key={b.id}
              className="choose__card"
              onClick={() => {
                selectBusiness(b.id);
                navigate("/home", { replace: true });
              }}
            >
              <div className="choose__avatar">{b.name.slice(0, 1)}</div>
              <div>
                <div style={{ fontWeight: 700 }}>{b.name}</div>
                <div className="muted small">{b.category}</div>
                <div className="small" style={{ color: "var(--brand-dark)" }}>
                  {t("onboarding.locations", { count: b.locations.length })}
                </div>
              </div>
              <span className="choose__arrow">→</span>
            </button>
          ))}

          {!adding && (
            <button className="choose__card choose__card--add" onClick={() => setAdding(true)}>
              <div className="choose__avatar choose__avatar--add">+</div>
              <div style={{ fontWeight: 700 }}>{t("onboarding.addBusiness")}</div>
            </button>
          )}
        </div>

        {adding && (
          <form className="choose__form" onSubmit={submitAdd}>
            <div className="row row--between">
              <h2 style={{ fontSize: 17, margin: 0 }}>{t("onboarding.newBusinessTitle")}</h2>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setAdding(false); setError(""); }}>
                {t("common.cancel")}
              </button>
            </div>

            <div className="field">
              <label>{t("onboarding.businessNameLabel")}</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("onboarding.namePlaceholder")}
                autoFocus
              />
            </div>

            <div className="field">
              <label>{t("onboarding.categoryLabel")}</label>
              <input
                className="input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder={t("onboarding.categoryPlaceholder")}
              />
            </div>

            <div className="field">
              <label>{t("onboarding.googleAccountLabel")}</label>
              <input
                className="input"
                type="email"
                value={googleAccount}
                onChange={(e) => setGoogleAccount(e.target.value)}
                placeholder={session?.email ?? ""}
              />
            </div>

            <div className="field">
              <label>{t("onboarding.locationsLabel")}</label>
              <div className="row">
                <input
                  className="input"
                  value={cityInput}
                  placeholder={t("onboarding.locationPlaceholder")}
                  onChange={(e) => setCityInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCity();
                    }
                  }}
                />
                <button type="button" className="btn btn--soft" onClick={addCity} disabled={!cityInput.trim()}>
                  {t("onboarding.addLocation")}
                </button>
              </div>
              <div className="choose__locs">
                {cities.length === 0 && <span className="small muted">{t("onboarding.locationsEmpty")}</span>}
                {cities.map((city) => (
                  <span key={city} className="choose__loc is-on" style={{ justifyContent: "space-between" }}>
                    <span>{name.trim() || t("onboarding.newBusinessFallback")} — {city}</span>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      aria-label={t("common.remove")}
                      onClick={() => setCities((prev) => prev.filter((c) => c !== city))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {error && <p className="onb__error">{error}</p>}

            <p className="muted small" style={{ margin: 0 }}>
              {t("onboarding.newBusinessHint")}
            </p>
            <button className="btn btn--brand" type="submit">{t("onboarding.createBusiness")}</button>
          </form>
        )}

        <div className="row row--between" style={{ marginTop: "1.6rem" }}>
          <span className="muted small">{session?.email}</span>
          <button
            className="btn btn--ghost btn--sm"
            onClick={() => {
              logout();
              navigate("/login", { replace: true });
            }}
          >
            {t("onboarding.logOut")}
          </button>
        </div>
      </div>

      <style>{`
        .choose { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--brand); padding: 1.5rem; }
        .choose__inner { width: min(560px, 94vw); background: #fff; border-radius: var(--ds-radius-lg); padding: 2rem; }
        .choose__inner h1 { font-size: 26px; margin-top: 0.9rem; }
        .choose__grid { display: flex; flex-direction: column; gap: 0.7rem; margin-top: 1.3rem; }
        .choose__card { display: flex; align-items: center; gap: 0.9rem; text-align: left; background: #fff; border: 1px solid var(--ds-main-border); border-radius: var(--ds-radius-lg); padding: 0.9rem 1rem; cursor: pointer; transition: border-color .15s, box-shadow .15s; font-size: 14px; }
        .choose__card:hover { border-color: var(--brand); box-shadow: var(--shadow-md); }
        .choose__card--add { border-style: dashed; color: var(--brand-dark); }
        .choose__avatar { width: 42px; height: 42px; border-radius: 12px; background: var(--brand); color: #fff; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 18px; flex-shrink: 0; }
        .choose__avatar--add { background: #eef6e4; color: var(--brand-dark); font-size: 22px; }
        .choose__arrow { margin-left: auto; color: var(--ds-primary-20); font-size: 18px; }
        .choose__form { margin-top: 0.9rem; border: 1px solid var(--ds-main-border); border-radius: var(--ds-radius-lg); padding: 1rem; display: flex; flex-direction: column; gap: 0.7rem; }
        .choose__form h2 { margin-top: 0; }
        .choose__form .field { display: flex; flex-direction: column; gap: 0.3rem; }
        .choose__form label { font-size: 12.5px; font-weight: 600; color: var(--ds-text-2); }
        .choose__locs { display: flex; flex-direction: column; gap: 0.35rem; }
        .choose__loc { display: flex; align-items: center; gap: 0.5rem; font-size: 13.5px; border: 1px solid var(--ds-main-border); border-radius: 10px; padding: 0.45rem 0.6rem; cursor: pointer; }
        .choose__loc.is-on { border-color: var(--brand); background: #f4faec; }
      `}</style>
    </div>
  );
}
