import { useQuery } from "@tanstack/react-query";
import { apiGetWebsite } from "../lib/visibilityApi";
import { THEMES } from "../lib/visibilityApi";
import { apiGetReviews } from "../lib/coreApi";
import { activeBusiness, isDemoBusiness } from "../lib/scope";
import { Spinner, Stars } from "../components/ui";

/**
 * Public, unguarded website preview (/preview/website) —
 * renders the site exactly as configured in the builder.
 */
export default function WebsitePreviewPage() {
  const { data: s, isLoading } = useQuery({ queryKey: ["website"], queryFn: apiGetWebsite });
  const { data: liveReviews = [] } = useQuery({ queryKey: ["reviews"], queryFn: apiGetReviews });

  if (isLoading || !s) return <Spinner label="Loading site…" />;

  const theme = THEMES.find((t) => t.id === s.theme) ?? THEMES[0];
  const visible = s.sections.filter((x) => x.visible).map((x) => x.key);
  const serif = s.template === "elegant";
  const tall = s.template === "social";

  // Demo business keeps the café content; new businesses get neutral,
  // name/category-derived copy (and their own live reviews).
  const demo = isDemoBusiness();
  const biz = activeBusiness();
  const name = biz?.name ?? "My Business";
  const cat = biz?.category ?? "Local Business";
  const city = biz?.locations[0]?.split(" — ").pop() ?? "";
  const coverSub = demo
    ? "☕ Coffee shop · 142 Atlantic Ave, Brooklyn, NY"
    : `☕ ${cat}${city ? ` · ${city}` : ""}`;
  const serviceCards = demo
    ? [
        ["Espresso Bar", "Single-origin shots, flat whites and cold brew, pulled all day."],
        ["Pastry Counter", "Croissants, cookies and seasonal tarts baked fresh each morning."],
        ["Catering", "Coffee carts and pastry boxes for offices and events."],
      ]
    : [
        [cat, `Professional ${cat.toLowerCase()} services from ${name}.`],
        ["Customer care", `Questions? The ${name} team is happy to help.`],
        ["Get a quote", "Reach out for pricing, availability and custom requests."],
      ];
  const hourRows = demo
    ? [
        ["Monday – Thursday", "7:00 – 18:00"],
        ["Friday", "7:00 – 19:00"],
        ["Saturday – Sunday", "8:00 – 16:00"],
      ]
    : [
        ["Monday – Friday", "9:00 – 17:00"],
        ["Saturday – Sunday", "Closed"],
      ];
  const faqs = demo
    ? [
        ["Do you have Wi-Fi?", "Yes — free for all customers, no purchase required."],
        ["Are dogs welcome?", "Absolutely, leashed dogs are welcome on the patio."],
        ["Do you take reservations?", "Walk-ins always; larger groups can book via our booking link."],
      ]
    : [
        [`What areas do you serve?`, `${name} is a local ${cat.toLowerCase()} — contact us for details.`],
        ["How can I reach you?", "Send us a message below or call — we reply within one business day."],
        ["Do I need an appointment?", "Walk-ins welcome where possible; reach out to confirm availability."],
      ];
  const blogPosts = demo
    ? [
        ["New single-origin: Ethiopia Guji", "Notes of peach and jasmine — on bar now."],
        ["Weekend pastry drop", "Saturday mornings: cardamom buns while they last."],
      ]
    : [
        ["Welcome to our blog", `News and updates from ${name} — first post coming soon.`],
        ["Stay tuned", "Follow along for offers, events and new arrivals."],
      ];

  const reviewQuotes = liveReviews.slice(0, 3).map((r) => [
    r.reviewerName,
    r.text,
    r.maxRating === 10 ? Math.round(r.rating / 2) : r.rating,
  ]);

  return (
    <div className="wpp" style={{ background: theme.bg, color: theme.accent, fontFamily: serif ? "Georgia, 'Times New Roman', serif" : undefined }}>
      <div className="wpp__chrome">
        <span className="fl__url">{s.customDomain || `${s.subdomain}.megaboa.site`}</span>
        <a className="fl__close" href="/visibility/website">✕ close preview</a>
      </div>

      <div className="wpp__site">
        {visible.includes("navigation") && (
          <nav className="wpp__nav">
            <b>☀️ {name}</b>
            <span className="row" style={{ gap: "1.1rem", fontSize: 13.5 }}>
              <a href="#services">Services</a><a href="#hours">Hours</a><a href="#contact">Contact</a>
            </span>
          </nav>
        )}

        <div style={{ display: "flex", flexDirection: tall ? "column" : "row", gap: "1rem" }}>
          {visible.includes("header") && (
            <header className="wpp__cover" style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent}c9)` }}>
              <h1 style={{ margin: 0, color: "#fff" }}>{name}</h1>
              <p style={{ color: "rgba(255,255,255,.9)", margin: ".3rem 0 0" }}>
                {coverSub}
              </p>
              <div className="row" style={{ gap: ".6rem", marginTop: "1.1rem" }}>
                <span className="wpp__btn" style={{ background: "#fff", color: theme.accent }}>{demo ? "Order ahead" : "Get in touch"}</span>
                <span className="wpp__btn" style={{ border: "1.5px solid rgba(255,255,255,.8)", color: "#fff" }}>Get directions</span>
              </div>
            </header>
          )}

          {visible.includes("photos") && (
            <div className="wpp__photos" style={{ flex: tall ? undefined : 1 }}>
              {(demo ? ["☕", "🥐", "🍪", "🪑", "🌇", "🌿"] : ["🏢", "📸", "✨", "📍", "🕘", "💬"]).map((e, i) => <span key={i}>{e}</span>)}
            </div>
          )}
        </div>

        <main className="wpp__main">
          {visible.includes("services") && (
            <section id="services" className="wpp__section">
              <h2>Services</h2>
              <div className="wpp__cards">
                {serviceCards.map(([t, d]) => (
                  <div key={t} className="wpp__card">
                    <b>{t}</b>
                    <p className="small" style={{ margin: ".3rem 0 0", opacity: .8 }}>{d}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {visible.includes("reviews") && reviewQuotes.length > 0 && (
            <section className="wpp__section">
              <h2>What people say</h2>
              {reviewQuotes.map(([n, t, st]) => (
                <div key={n as string} className="wpp__review">
                  <Stars rating={st as number} />
                  <p className="small" style={{ margin: ".2rem 0 0" }}>“{t}” — <b>{n}</b></p>
                </div>
              ))}
            </section>
          )}

          {visible.includes("hours") && (
            <section id="hours" className="wpp__section">
              <h2>Hours</h2>
              <table className="wpp__hours">
                <tbody>
                  {hourRows.map(([d, h]) => (
                    <tr key={d}><td>{d}</td><td>{h}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {visible.includes("map") && (
            <section className="wpp__section">
              <h2>Find us</h2>
              <div className="wpp__map">
                <span style={{ fontSize: 30 }}>📍</span>
                <b>{demo ? "142 Atlantic Ave, Brooklyn, NY 11201" : biz?.locations[0] ?? "Add your address"}</b>
                <span className="small" style={{ opacity: .75 }}>
                  {demo ? "Between Smith St & Court St · 4 min from Borough Hall" : "Full address syncs from your Google Business Profile."}
                </span>
              </div>
            </section>
          )}

          {visible.includes("faq") && (
            <section className="wpp__section">
              <h2>Questions</h2>
              {faqs.map(([q, a]) => (
                <details key={q} className="wpp__faq">
                  <summary>{q}</summary>
                  <p className="small" style={{ margin: ".4rem 0 0", opacity: .8 }}>{a}</p>
                </details>
              ))}
            </section>
          )}

          {visible.includes("contact") && (
            <section id="contact" className="wpp__section">
              <h2>Contact us</h2>
              <form className="wpp__form" onSubmit={(e) => e.preventDefault()}>
                <input className="input" placeholder="Your name" />
                <input className="input" placeholder="Email" />
                <textarea className="textarea" rows={4} placeholder="Message" />
                <button className="btn btn--brand" type="submit" style={{ alignSelf: "flex-start" }}>Send message</button>
              </form>
            </section>
          )}

          {visible.includes("blog") && (
            <section className="wpp__section">
              <h2>From the blog</h2>
              <div className="wpp__cards">
                {blogPosts.map(([t, d]) => (
                  <div key={t} className="wpp__card"><b>{t}</b><p className="small" style={{ margin: ".3rem 0 0", opacity: .8 }}>{d}</p></div>
                ))}
              </div>
            </section>
          )}
        </main>

        {visible.includes("footer") && (
          <footer className="wpp__footer small">
            © 2026 {name} · {s.customDomain || `${s.subdomain}.megaboa.site`} · ☀️ Powered by Megaboa
          </footer>
        )}
      </div>

      <style>{`
        .wpp { min-height: 100vh; }
        .wpp__chrome { background: #fff; border-bottom: 1px solid var(--ds-main-border); display: flex; align-items: center; justify-content: space-between; padding: .55rem 1rem; position: sticky; top: 0; z-index: 5; }
        .wpp__site { max-width: 960px; margin: 0 auto; padding-bottom: 2rem; }
        .wpp__nav { display: flex; justify-content: space-between; align-items: center; padding: .9rem 1.2rem; background: rgba(255,255,255,.8); }
        .wpp__nav a { color: inherit; text-decoration: none; opacity: .8; }
        .wpp__nav a:hover { opacity: 1; text-decoration: underline; }
        .wpp__cover { margin: 1rem; border-radius: 18px; padding: 3.2rem 2rem; text-align: center; }
        .wpp__cover h1 { font-size: 40px; }
        .wpp__btn { display: inline-block; padding: .6rem 1.3rem; border-radius: 99px; font-weight: 700; font-size: 14px; }
        .wpp__photos { display: grid; grid-template-columns: repeat(3, 1fr); gap: .6rem; margin: 0 1rem; }
        .wpp__photos span { background: rgba(255,255,255,.85); border-radius: 12px; font-size: 34px; text-align: center; padding: 1.4rem 0; }
        .wpp__main { padding: 0 1.2rem; display: flex; flex-direction: column; gap: 1.2rem; }
        .wpp__section { background: rgba(255,255,255,.85); border-radius: 16px; padding: 1.4rem 1.5rem; }
        .wpp__section h2 { margin: 0 0 .9rem; font-size: 22px; }
        .wpp__cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: .8rem; }
        .wpp__card { background: rgba(255,255,255,.9); border: 1px solid rgba(0,0,0,.07); border-radius: 12px; padding: .9rem 1rem; }
        .wpp__review { padding: .55rem 0; border-bottom: 1px dashed rgba(0,0,0,.1); }
        .wpp__review:last-child { border-bottom: none; }
        .wpp__hours { width: 100%; border-collapse: collapse; font-size: 14.5px; }
        .wpp__hours td { padding: .45rem 0; border-bottom: 1px dashed rgba(0,0,0,.12); }
        .wpp__hours td:last-child { text-align: right; font-weight: 700; }
        .wpp__map { display: flex; flex-direction: column; align-items: center; gap: .35rem; text-align: center; background: rgba(255,255,255,.9); border: 2px dashed rgba(0,0,0,.14); border-radius: 14px; padding: 2.2rem 1rem; }
        .wpp__faq { border-bottom: 1px dashed rgba(0,0,0,.12); padding: .55rem 0; }
        .wpp__faq summary { cursor: pointer; font-weight: 700; font-size: 14.5px; }
        .wpp__form { display: flex; flex-direction: column; gap: .7rem; max-width: 460px; }
        .wpp__footer { text-align: center; padding: 1.4rem; opacity: .75; }
      `}</style>
    </div>
  );
}
