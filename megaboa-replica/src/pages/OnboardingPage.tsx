import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../store/auth";

const STEPS = ["onboarding.stepPassword", "onboarding.stepBusiness", "onboarding.stepGoogle"] as const;

export default function OnboardingPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { session, addBusiness, selectBusiness, logout } = useAuth();

  const [step, setStep] = useState(0);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [googleAccount, setGoogleAccount] = useState<string | null>(null);
  const [chosenLocations, setChosenLocations] = useState<string[]>([]);
  const [locInput, setLocInput] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function addLocation() {
    const city = locInput.trim();
    if (!city) return;
    const full = `${businessName.trim() || "My Business"} — ${city}`;
    if (!chosenLocations.includes(full)) setChosenLocations((prev) => [...prev, full]);
    setLocInput("");
  }

  function next(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (step === 0) {
      if (password.length < 6) return setError(t("onboarding.passwordTooShort"));
      if (password !== confirm) return setError(t("onboarding.passwordMismatch"));
      setStep(1);
    } else if (step === 1) {
      if (businessName.trim().length < 2) return setError(t("onboarding.enterBusinessName"));
      setStep(2);
    }
  }

  function finish() {
    if (!googleAccount || chosenLocations.length === 0) {
      setError(t("onboarding.selectGoogleLocationError"));
      return;
    }
    setBusy(true);
    // simulate Google OAuth + location import, then create the business via the API
    setTimeout(async () => {
      try {
        const id = await addBusiness(businessName.trim() || "My Business", googleAccount, chosenLocations);
        selectBusiness(id);
        navigate("/", { replace: true });
      } catch (err) {
        setBusy(false);
        setError(err instanceof Error ? err.message : t("onboarding.somethingWentWrong"));
      }
    }, 800);
  }

  return (
    <div className="onb">
      <div className="onb__panel card">
        <div className="onb__brand">MEGABOA</div>

        {/* stepper */}
        <div className="onb__steps">
          {STEPS.map((label, i) => (
            <div key={label} className={`onb__step ${i === step ? "is-active" : ""} ${i < step ? "is-done" : ""}`}>
              <span className="onb__stepNum">{i < step ? "✓" : i + 1}</span>
              <span className="onb__stepLabel">{t(label)}</span>
              {i < STEPS.length - 1 && <span className="onb__stepBar" />}
            </div>
          ))}
        </div>

        <p className="muted small" style={{ marginBottom: "1rem" }}>
          {t("onboarding.signedInAs")} <b>{session?.email}</b>
        </p>

        {step === 0 && (
          <form onSubmit={next} className="onb__body">
            <h2>{t(STEPS[0])}</h2>
            <div className="field">
              <label>{t("onboarding.passwordLabel")}</label>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
            </div>
            <div className="field">
              <label>{t("onboarding.confirmPasswordLabel")}</label>
              <input className="input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            {error && <p className="onb__error">{error}</p>}
            <button className="btn btn--brand" type="submit">{t("onboarding.continueBtn")}</button>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={next} className="onb__body">
            <h2>{t(STEPS[1])}</h2>
            <div className="field">
              <label>{t("onboarding.businessNameLabel")}</label>
              <input
                className="input"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder={t("onboarding.businessPlaceholder")}
                autoFocus
              />
            </div>
            {error && <p className="onb__error">{error}</p>}
            <div className="row">
              <button className="btn btn--ghost" type="button" onClick={() => setStep(0)}>{t("onboarding.backBtn")}</button>
              <button className="btn btn--brand" type="submit">{t("onboarding.continueBtn")}</button>
            </div>
          </form>
        )}

        {step === 2 && (
          <div className="onb__body">
            <h2>{t(STEPS[2])}</h2>
            <p className="muted small">{t("onboarding.googleDesc")}</p>

            {!googleAccount ? (
              <button className="btn btn--ghost" style={{ marginTop: "0.8rem" }} onClick={() => setGoogleAccount(session?.email ?? "user@gmail.com")}>
                <svg width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.6 30.2.5 24 .5 14.6.5 6.5 5.9 2.6 13.8l7.8 6.1C12.3 13.8 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.2-.4-4.7H24v9h12.7c-.6 3-2.3 5.5-4.9 7.2l7.6 5.9c4.4-4.1 7.1-10.2 7.1-17.4z"/><path fill="#FBBC05" d="M10.4 28.1a14.6 14.6 0 0 1 0-8.2l-7.8-6.1a23.5 23.5 0 0 0 0 20.4l7.8-6.1z"/><path fill="#34A853" d="M24 47.5c6.2 0 11.5-2 15.4-5.6l-7.6-5.9c-2.1 1.4-4.8 2.3-7.8 2.3-6.4 0-11.7-4.3-13.6-10.2l-7.8 6.1C6.5 42.1 14.6 47.5 24 47.5z"/></svg>
                {t("onboarding.signInGoogle")}
              </button>
            ) : (
              <>
                <p className="small" style={{ margin: "0.8rem 0 0.3rem" }}>
                  <b>{t("onboarding.selectAccountLabel")}</b> — {googleAccount}
                </p>
                <div className="field">
                  <label>{t("onboarding.locationsLabel")}</label>
                  <div className="row">
                    <input
                      className="input"
                      value={locInput}
                      placeholder={t("onboarding.locationPlaceholder")}
                      onChange={(e) => setLocInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addLocation();
                        }
                      }}
                    />
                    <button type="button" className="btn btn--soft" onClick={addLocation} disabled={!locInput.trim()}>
                      {t("onboarding.addLocation")}
                    </button>
                  </div>
                  <div className="onb__locations">
                    {chosenLocations.length === 0 && (
                      <span className="small muted">{t("onboarding.locationsEmpty")}</span>
                    )}
                    {chosenLocations.map((loc) => (
                      <span key={loc} className="onb__loc is-checked" style={{ justifyContent: "space-between" }}>
                        <span>{loc}</span>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          aria-label={t("common.remove")}
                          onClick={() => setChosenLocations((prev) => prev.filter((l) => l !== loc))}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </>
            )}

            {error && <p className="onb__error">{error}</p>}

            <div className="row" style={{ marginTop: "1rem" }}>
              <button className="btn btn--ghost" type="button" onClick={() => setStep(1)}>{t("onboarding.backBtn")}</button>
              <button className="btn btn--brand" type="button" onClick={finish} disabled={busy || !googleAccount || chosenLocations.length === 0}>
                {busy ? t("onboarding.connecting") : t("onboarding.finishSetup")}
              </button>
            </div>
          </div>
        )}

        <button className="login__link small" style={{ marginTop: "1.4rem", color: "var(--ds-primary-50)" }} onClick={logout}>
          {t("onboarding.logOut")}
        </button>
      </div>

      <style>{`
        .onb { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: var(--ds-background); padding: 1.5rem; }
        .onb__panel { width: min(620px, 94vw); padding: 2rem; }
        .onb__brand { font-size: 11px; font-weight: 800; letter-spacing: 0.22em; color: var(--brand-dark); margin-bottom: 1.4rem; }
        .onb__steps { display: flex; gap: 0.4rem; margin-bottom: 1.4rem; }
        .onb__step { display: flex; align-items: center; gap: 0.45rem; flex: 1; font-size: 12px; color: var(--ds-primary-50); }
        .onb__step.is-active { color: var(--brand-dark); font-weight: 700; }
        .onb__step.is-done { color: var(--ds-main-green-dark); }
        .onb__stepNum { width: 22px; height: 22px; border-radius: 50%; background: var(--ds-primary-5); display: inline-flex; align-items: center; justify-content: center; font-weight: 700; flex-shrink: 0; }
        .onb__step.is-active .onb__stepNum { background: var(--brand); color: #fff; }
        .onb__step.is-done .onb__stepNum { background: rgba(51,176,116,.15); color: var(--ds-main-green-dark); }
        .onb__stepBar { flex: 1; height: 2px; background: var(--ds-primary-5); border-radius: 2px; }
        .onb__body { display: flex; flex-direction: column; gap: 0.9rem; }
        .onb__body h2 { font-size: 22px; }
        .onb__error { color: var(--ds-danger); font-size: 13.5px; }
        .onb__locations { display: flex; flex-direction: column; gap: 0.5rem; }
        .onb__loc { display: flex; align-items: center; gap: 0.6rem; border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: 0.6rem 0.8rem; cursor: pointer; font-size: 14px; }
        .onb__loc.is-checked { border-color: var(--brand); background: var(--brand-tint); }
      `}</style>
    </div>
  );
}
