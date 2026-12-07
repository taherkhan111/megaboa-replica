import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../store/auth";
import { useToast } from "../components/ui";

type Mode = "password" | "magic";

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { login, sendMagicLink, completeMagicLink } = useAuth();

  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [error, setError] = useState("");

  const emailValid = email.includes("@");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "password") {
        await login(email, password);
        navigate("/", { replace: true });
      } else {
        await sendMagicLink(email);
        setMagicSent(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t("login.somethingWentWrong"));
    } finally {
      setBusy(false);
    }
  }

  async function handleForgot() {
    if (!emailValid) {
      toast(t("login.emailFirst", { field: t("login.email") }));
      return;
    }
    await sendMagicLink(email);
    toast(t("login.resetSent"));
  }

  if (magicSent) {
    return (
      <div className="login">
        <div className="login__logo">MEGABOA</div>
        <form
          className="login__form"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setBusy(true);
            try {
              await completeMagicLink(email);
              navigate("/", { replace: true });
            } catch (err) {
              setError(err instanceof Error ? err.message : t("login.somethingWentWrong"));
            } finally {
              setBusy(false);
            }
          }}
        >
          <h1 className="login__title">{t("login.magicTitle")}</h1>
          <p className="login__hint">{t("login.magicBody", { email })}</p>
          <button className="btn btn--pill btn--block login__submit" type="submit" disabled={busy}>
            {busy ? "…" : `${t("login.magicOpen")} →`}
          </button>
          <button
            type="button"
            className="login__link"
            onClick={() => {
              setMagicSent(false);
              setMode("password");
            }}
          >
            ← {t("login.back")}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="login">
      <div className="login__logo">MEGABOA</div>
      <form className="login__form" onSubmit={handleSubmit}>
        <h1 className="login__title">{t("login.title")}</h1>

        <div className="field login__field">
          <label htmlFor="email">{t("login.email")}</label>
          <input
            id="email"
            className="login__input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        {mode === "password" && (
          <div className="field login__field">
            <label htmlFor="password">{t("login.password")}</label>
            <div style={{ position: "relative" }}>
              <input
                id="password"
                className="login__input"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="login__eye"
                aria-label={t("login.togglePassword")}
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
              >
                {showPassword ? "👁" : "👁‍🗨"}
              </button>
            </div>
          </div>
        )}

        {error && <p className="login__error">{error}</p>}

        <button className="btn btn--pill btn--block login__submit" type="submit" disabled={busy || !emailValid}>
          {busy ? "…" : mode === "password" ? `${t("login.submit")} →` : t("login.sendLink")}
        </button>

        <button type="button" className="login__link login__link--left" onClick={handleForgot}>
          {t("login.forgot")}
        </button>

        <button
          type="button"
          className="login__link login__link--left"
          onClick={() => setMode(mode === "password" ? "magic" : "password")}
        >
          {mode === "password" ? t("login.magic") : t("login.withPassword", { title: t("login.title") })}
        </button>
      </form>

      <style>{`
        .login {
          min-height: 100vh;
          background: var(--brand);
          display: flex;
          flex-direction: column;
          position: relative;
        }
        .login__logo {
          position: absolute;
          top: 28px;
          left: 36px;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.22em;
          color: #1c2b10;
        }
        .login__form {
          width: min(700px, 90vw);
          margin: auto;
          padding: 6rem 0 4rem;
          display: flex;
          flex-direction: column;
          gap: 1.6rem;
        }
        .login__title {
          font-size: clamp(34px, 5vw, 48px);
          font-weight: 800;
          color: #fff;
          letter-spacing: -0.01em;
        }
        .login__hint { color: rgba(255,255,255,0.85); font-size: 15px; margin-top: -0.6rem; }
        .login__field label {
          color: rgba(255,255,255,0.95);
          font-size: 22px;
          font-weight: 600;
        }
        .login__input {
          width: 100%;
          background: transparent;
          border: none;
          border-bottom: 2px solid rgba(255,255,255,0.85);
          color: #fff;
          font-size: 20px;
          padding: 0.5rem 2rem 0.5rem 0;
          outline: none;
        }
        .login__input:focus { border-bottom-color: #fff; }
        .login__eye {
          position: absolute;
          right: 0;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          font-size: 18px;
          cursor: pointer;
          opacity: 0.9;
        }
        .login__submit {
          background: var(--brand-soft);
          color: var(--brand-dark);
          font-size: 19px;
          height: 64px;
          font-weight: 700;
          margin-top: 0.6rem;
        }
        .login__submit:hover { background: #b6d18f; }
        .login__submit:disabled { opacity: 0.65; }
        .login__link {
          background: none;
          border: none;
          color: #fff;
          font-size: 17px;
          cursor: pointer;
          padding: 0;
          text-align: left;
          text-decoration: none;
        }
        .login__link:hover { text-decoration: underline; }
        .login__link--left { align-self: flex-start; }
        .login__error {
          color: #ffe2e2;
          background: rgba(120, 20, 20, 0.35);
          border-radius: 8px;
          padding: 0.5rem 0.8rem;
          font-size: 14px;
        }
      `}</style>
    </div>
  );
}
