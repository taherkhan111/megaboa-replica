import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiGetOptInSettings, apiSubmitOptIn } from "../lib/peopleApi";
import { businessName } from "../lib/scope";
import { Spinner } from "../components/ui";

/**
 * Public, unguarded opt-in form (/preview/optin).
 * Submits create a real Contact (tagged Newsletter) visible in the app.
 */
export default function OptInPreview() {
  const { data: settings, isLoading } = useQuery({ queryKey: ["optin"], queryFn: apiGetOptInSettings });

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  if (isLoading || !settings) return <Spinner label="Loading page…" />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (settings!.requireEmail && !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (settings!.requirePhone && phone.trim().length < 6) {
      setError("Please enter your phone number.");
      return;
    }
    setBusy(true);
    try {
      await apiSubmitOptIn({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), phone: phone.trim() });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="oi">
      <div className="oi__chrome">
        <span className="fl__url">{settings.shortUrl}</span>
        <a className="fl__close" href="/">✕ close preview</a>
      </div>

      <div className="oi__stage">
        <div className="oi__card">
          <div className="oi__logo">☀️ {businessName()}</div>

          {!done ? (
            <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "0.8rem" }}>
              <h1>{settings.title}</h1>
              <p className="muted small">{settings.subtitle}</p>

              <div className="row" style={{ gap: "0.6rem" }}>
                <div className="field" style={{ flex: 1 }}>
                  <label>First name</label>
                  <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                </div>
                <div className="field" style={{ flex: 1 }}>
                  <label>Last name</label>
                  <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                </div>
              </div>

              {settings.requireEmail && (
                <div className="field">
                  <label>Email *</label>
                  <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
              )}

              {settings.requirePhone && (
                <div className="field">
                  <label>Phone *</label>
                  <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 917 555 0100" required />
                </div>
              )}

              {error && <p style={{ color: "var(--ds-danger)", fontSize: 13.5 }}>{error}</p>}

              <button className="btn btn--brand btn--block btn--pill" type="submit" disabled={busy} style={{ height: "2.75rem" }}>
                {busy ? "Joining…" : settings.buttonText}
              </button>

              <p className="muted small" style={{ textAlign: "center" }}>
                We'll never share your data. Unsubscribe any time.
              </p>
            </form>
          ) : (
            <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: "0.7rem", alignItems: "center" }}>
              <div style={{ fontSize: 44 }}>🎉</div>
              <h1>You're in!</h1>
              <p className="muted">{settings.thankYouText}</p>
              {settings.redirectReviewLink && (
                <a className="btn btn--brand" href="/preview/review-link">Leave us a review while you're here →</a>
              )}
              <p className="muted small">
                (This submission was added to the app's <b>Contacts</b> with the Newsletter tag — check it there.)
              </p>
              <button className="btn btn--ghost btn--sm" onClick={() => { setDone(false); setFirstName(""); setLastName(""); setEmail(""); setPhone(""); }}>
                Restart preview
              </button>
            </div>
          )}

          {!settings.disableBranding && (
            <p className="muted small" style={{ textAlign: "center", marginTop: "0.8rem" }}>Powered by Megaboa</p>
          )}
        </div>
      </div>

      <style>{`
        .oi { min-height: 100vh; background: #f2f4ee; font-family: var(--font-sans); }
        .oi__chrome { background: #fff; border-bottom: 1px solid var(--ds-main-border); display: flex; align-items: center; justify-content: space-between; padding: .55rem 1rem; }
        .oi__stage { display: flex; justify-content: center; padding: 3rem 1rem; }
        .oi__card { width: min(460px, 94vw); background: #fff; border-radius: 20px; box-shadow: var(--shadow-md); padding: 2rem; }
        .oi__logo { font-weight: 800; color: var(--brand-dark); text-align: center; margin-bottom: 1rem; letter-spacing: .04em; }
        .oi__card h1 { font-size: 23px; text-align: center; }
        .oi__card .muted { text-align: center; }
      `}</style>
    </div>
  );
}
