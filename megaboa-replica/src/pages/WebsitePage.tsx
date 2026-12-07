import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetWebsite, apiSaveWebsite, searchConsoleStats, THEMES } from "../lib/visibilityApi";
import { apiGetReviews } from "../lib/coreApi";
import { activeBusiness, businessName, isDemoBusiness } from "../lib/scope";
import type { WebsiteSettings } from "../types";
import { Spinner, Stars, useToast } from "../components/ui";

type Tab = "editor" | "publish";

const TEMPLATES: { id: WebsiteSettings["template"]; titleKey: string; descriptionKey: string }[] = [
  { id: "modern", titleKey: "templateModern", descriptionKey: "templateModernDesc" },
  { id: "elegant", titleKey: "templateElegant", descriptionKey: "templateElegantDesc" },
  { id: "social", titleKey: "templateSocial", descriptionKey: "templateSocialDesc" },
];

export default function WebsitePage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["website"], queryFn: apiGetWebsite });
  const [draft, setDraft] = useState<WebsiteSettings | null>(null);
  const [tab, setTab] = useState<Tab>("editor");

  useEffect(() => {
    if (data && !draft) setDraft(data);
  }, [data, draft]);

  const saveMutation = useMutation({
    mutationFn: apiSaveWebsite,
    onSuccess: (saved) => {
      queryClient.setQueryData(["website"], saved);
      toast(t("website.toastSaved"));
    },
  });

  if (isLoading || !draft) return <Spinner label={t("website.loading")} />;

  const dirty = JSON.stringify(draft) !== JSON.stringify(data);

  function update<K extends keyof WebsiteSettings>(key: K, value: WebsiteSettings[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  }

  function moveSection(index: number, dir: -1 | 1) {
    setDraft((d) => {
      if (!d) return d;
      const sections = [...d.sections];
      const j = index + dir;
      if (j < 0 || j >= sections.length) return d;
      [sections[index], sections[j]] = [sections[j], sections[index]];
      return { ...d, sections };
    });
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("website.title")}</h1>
          <p className="muted">{t("website.subtitle")}</p>
        </div>
        <div className="row">
          <a className="btn btn--ghost" href={`/preview/website`} target="_blank" rel="noreferrer">{t("website.openSite")}</a>
          <button className="btn btn--brand" disabled={!dirty || saveMutation.isPending} onClick={() => saveMutation.mutate(draft)}>
            {saveMutation.isPending ? t("common.saving") : dirty ? t("website.saveChanges") : t("website.saved")}
          </button>
        </div>
      </div>

      <div className="tabs">
        <button className={`tabs__tab ${tab === "editor" ? "is-active" : ""}`} onClick={() => setTab("editor")}>
          {t("website.tabEditor")} <span className="muted small" style={{ marginLeft: 6 }}>{t("website.tabEditorSub")}</span>
        </button>
        <button className={`tabs__tab ${tab === "publish" ? "is-active" : ""}`} onClick={() => setTab("publish")}>
          {t("website.tabPublish")} <span className="muted small" style={{ marginLeft: 6 }}>{t("website.tabPublishSub")}</span>
        </button>
      </div>

      {tab === "editor" && (
        <div className="grid grid--2" style={{ marginTop: "1rem" }}>
          <div>
            <div className="card">
              <div className="card__title">{t("website.templateTitle")}</div>
              <div className="wb__templates">
                {TEMPLATES.map((tpl) => (
                  <button key={tpl.id} className={`wb__template ${draft.template === tpl.id ? "is-on" : ""}`} onClick={() => update("template", tpl.id)}>
                    <b>{t(`website.${tpl.titleKey}`)}</b>
                    <span className="small muted">{t(`website.${tpl.descriptionKey}`)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card" style={{ marginTop: "1rem" }}>
              <div className="card__title">{t("website.themeTitle")}</div>
              <div className="wb__themes">
                {THEMES.map((th) => (
                  <button
                    key={th.id}
                    className={`wb__theme ${draft.theme === th.id ? "is-on" : ""}`}
                    onClick={() => update("theme", th.id)}
                    title={th.name}
                  >
                    <i style={{ background: th.accent }} />
                    <span className="small">{th.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card" style={{ marginTop: "1rem" }}>
              <div className="card__title">{t("website.sectionsTitle")}</div>
              <p className="muted small" style={{ marginTop: "-.3rem" }}>{t("website.sectionsDesc")}</p>
              <div className="wb__sections">
                {draft.sections.map((s, i) => (
                  <div key={s.id} className={`wb__section ${s.visible ? "" : "is-off"}`}>
                    <span className="muted" style={{ width: 18, fontSize: 12 }}>{i + 1}</span>
                    <b className="small" style={{ flex: 1 }}>{s.label}</b>
                    <button className="btn btn--ghost btn--sm" onClick={() => moveSection(i, -1)} disabled={i === 0}>↑</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => moveSection(i, 1)} disabled={i === draft.sections.length - 1}>↓</button>
                    <label className="wb__switch" title={s.visible ? t("common.hide") : t("common.show")}>
                      <input
                        type="checkbox"
                        checked={s.visible}
                        onChange={() => update("sections", draft.sections.map((x) => (x.id === s.id ? { ...x, visible: !x.visible } : x)))}
                      />
                      <span />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* live preview */}
          <div className="card" style={{ alignSelf: "start", position: "sticky", top: 74, padding: "1rem" }}>
            <div className="row row--between" style={{ marginBottom: ".6rem" }}>
              <div className="card__title" style={{ margin: 0 }}>{t("website.livePreview")}</div>
              <span className="muted small">{draft.template} · {THEMES.find((t) => t.id === draft.theme)?.name}</span>
            </div>
            <WebsitePreview settings={draft} />
          </div>
        </div>
      )}

      {tab === "publish" && (
        <PublishTab draft={draft} update={update} />
      )}

      <style>{`
        .wb__templates { display: grid; grid-template-columns: repeat(3, 1fr); gap: .5rem; }
        .wb__template { display: flex; flex-direction: column; gap: .15rem; align-items: flex-start; border: 1.5px solid var(--ds-main-border); background: #fff; border-radius: var(--ds-corners); padding: .65rem .75rem; cursor: pointer; text-align: left; font-size: 13px; }
        .wb__template.is-on { border-color: var(--brand); background: var(--brand-tint); }
        .wb__themes { display: grid; grid-template-columns: repeat(5, 1fr); gap: .45rem; }
        .wb__theme { display: flex; flex-direction: column; align-items: center; gap: .3rem; border: 1.5px solid var(--ds-main-border); background: #fff; border-radius: var(--ds-corners); padding: .5rem .3rem; cursor: pointer; font-size: 12px; }
        .wb__theme.is-on { border-color: var(--brand); box-shadow: 0 0 0 2px var(--brand-tint); }
        .wb__theme i { width: 26px; height: 26px; border-radius: 50%; display: block; }
        .wb__sections { display: flex; flex-direction: column; gap: .4rem; }
        .wb__section { display: flex; align-items: center; gap: .5rem; border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: .45rem .6rem; background: #fff; }
        .wb__section.is-off { opacity: .5; }
        .wb__switch { position: relative; display: inline-block; width: 34px; height: 19px; flex-shrink: 0; }
        .wb__switch input { opacity: 0; width: 0; height: 0; }
        .wb__switch span { position: absolute; inset: 0; background: var(--ds-primary-10); border-radius: 99px; transition: .15s; cursor: pointer; }
        .wb__switch span::before { content: ""; position: absolute; width: 13px; height: 13px; left: 3px; top: 3px; background: #fff; border-radius: 50%; transition: .15s; }
        .wb__switch input:checked + span { background: var(--brand); }
        .wb__switch input:checked + span::before { transform: translateX(15px); }
        .wb__seoCounter { font-size: 11.5px; color: var(--ds-primary-50); text-align: right; margin-top: .2rem; }
        .wb__seoCounter.is-over { color: var(--ds-danger); }
        .wb__statGrid { display: grid; grid-template-columns: repeat(3, 1fr); gap: .7rem; }
        .wb__stat { background: var(--ds-primary-5); border-radius: var(--ds-corners); padding: .7rem .8rem; }
        .wb__stat b { font-size: 22px; }
        .wb__spark { display: flex; align-items: flex-end; gap: 2px; height: 54px; margin-top: .6rem; }
        .wb__spark i { flex: 1; background: var(--brand); border-radius: 2px 2px 0 0; min-height: 3px; opacity: .85; }
        @media (max-width: 900px) { .grid--2 { grid-template-columns: 1fr !important; } .wb__templates { grid-template-columns: 1fr; } .wb__themes { grid-template-columns: repeat(3, 1fr); } }
      `}</style>
    </div>
  );
}

/* ---------------- live preview ---------------- */

function WebsitePreview({ settings }: { settings: WebsiteSettings }) {
  const { t } = useTranslation();
  const theme = THEMES.find((th) => th.id === settings.theme) ?? THEMES[0];
  const visible = settings.sections.filter((s) => s.visible).map((s) => s.key);
  const serif = settings.template === "elegant";
  const tall = settings.template === "social";

  // Demo business keeps the café content; new businesses get neutral,
  // name/category-derived copy (and their own live reviews).
  const demo = isDemoBusiness();
  const biz = activeBusiness();
  const name = biz?.name ?? "My Business";
  const cat = biz?.category ?? "Local Business";
  const city = biz?.locations[0]?.split(" — ").pop() ?? "";
  const coverSub = demo ? "Coffee shop · Brooklyn, NY" : `${cat}${city ? ` · ${city}` : ""}`;
  const services = demo
    ? ["Espresso Bar · single-origin shots, flat whites", "Pastry Counter · baked daily", "Catering · coffee carts for events"]
    : [`${cat} · our core service`, `${name} · local and here to help`, "Get a quote · contact us for pricing"];
  const faqs = demo
    ? ["Do you have Wi-Fi? — Yes, free for customers.", "Are dogs welcome? — Absolutely, on the patio."]
    : [`What do you offer? — ${cat} services tailored to you.`, "How do I reach you? — Send a message via the contact form."];
  const hours = demo
    ? ["Mon–Thu · 7:00 – 18:00", "Fri · 7:00 – 19:00", "Sat–Sun · 8:00 – 16:00"]
    : ["Mon–Fri · 9:00 – 17:00", "Sat–Sun · Closed"];
  const address = demo ? "142 Atlantic Ave, Brooklyn, NY 11201" : biz?.locations[0] ?? t("website.pvAddAddress");

  const { data: liveReviews = [] } = useQuery({ queryKey: ["reviews"], queryFn: apiGetReviews });
  const reviews = liveReviews.slice(0, 3).map((r) => ({
    name: r.reviewerName,
    text: r.text,
    stars: r.maxRating === 10 ? Math.round(r.rating / 2) : r.rating,
  }));

  return (
    <div className="wpv" style={{ background: theme.bg, color: theme.accent, fontFamily: serif ? "Georgia, serif" : undefined }}>
      {visible.includes("navigation") && (
        <div className="wpv__nav">
          <b>☀️ {name}</b>
          <span className="small">{demo ? t("website.pvNavDemo") : t("website.pvNav")}</span>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: tall ? "column" : "row", gap: 10 }}>
        {visible.includes("header") && (
          <div className="wpv__cover" style={{ background: `linear-gradient(135deg, ${theme.accent}, ${theme.accent}aa)` }}>
            <h2 style={{ margin: 0, color: "#fff" }}>{name}</h2>
            <span className="small" style={{ color: "rgba(255,255,255,.85)" }}>{coverSub}</span>
          </div>
        )}
        {visible.includes("photos") && (
          <div className="wpv__photos">
            {(demo ? ["☕", "🥐", "🪑", "🌇"] : ["🏢", "📸", "✨", "📍"]).map((e) => <span key={e}>{e}</span>)}
          </div>
        )}
      </div>

      {visible.includes("actions") && (
        <div className="wpv__row">
          <span className="wpv__btn" style={{ background: theme.accent, color: "#fff" }}>{demo ? t("website.pvOrderAhead") : t("website.pvGetInTouch")}</span>
          <span className="wpv__btn" style={{ border: `1.5px solid ${theme.accent}` }}>{t("website.pvGetDirections")}</span>
        </div>
      )}

      {visible.includes("services") && (
        <div className="wpv__block">
          <b>{t("website.pvServices")}</b>
          <div className="wpv__list small">
            {services.map((s) => <span key={s}>{s}</span>)}
          </div>
        </div>
      )}

      {visible.includes("reviews") && reviews.length > 0 && (
        <div className="wpv__block">
          <b>{t("website.pvWhatPeopleSay")}</b>
          {reviews.map((r) => (
            <div key={r.name} className="wpv__review">
              <Stars rating={r.stars} />
              <span className="small">“{r.text}” — {r.name}</span>
            </div>
          ))}
        </div>
      )}

      {visible.includes("hours") && (
        <div className="wpv__block">
          <b>{t("website.pvHours")}</b>
          <div className="wpv__list small">
            {hours.map((h) => <span key={h}>{h}</span>)}
          </div>
        </div>
      )}

      {visible.includes("map") && (
        <div className="wpv__map small">📍 {address}</div>
      )}

      {visible.includes("faq") && (
        <div className="wpv__block">
          <b>{t("website.pvQuestions")}</b>
          <div className="wpv__list small">
            {faqs.map((f) => <span key={f}>{f}</span>)}
          </div>
        </div>
      )}

      {visible.includes("contact") && (
        <div className="wpv__block">
          <b>{t("website.pvContact")}</b>
          <div className="wpv__fakeInput small">{t("website.pvYourName")}</div>
          <div className="wpv__fakeInput small">{t("common.email")}</div>
          <div className="wpv__fakeInput small" style={{ height: 34 }}>{t("website.pvMessage")}</div>
        </div>
      )}

      {visible.includes("blog") && (
        <div className="wpv__block">
          <b>{t("website.pvBlog")}</b>
          <div className="wpv__list small"><span>{demo ? "New single-origin: Ethiopia Guji →" : t("website.pvBlogLatest", { name })}</span></div>
        </div>
      )}

      {visible.includes("footer") && (
        <div className="wpv__footer small">© 2026 {businessName()} · {settings.subdomain}.megaboa.site</div>
      )}

      <style>{`
        .wpv { border: 1px solid var(--ds-main-border); border-radius: 14px; overflow: hidden; font-size: 13px; max-height: 640px; overflow-y: auto; }
        .wpv__nav { display: flex; justify-content: space-between; align-items: center; padding: .6rem .9rem; background: rgba(255,255,255,.75); border-bottom: 1px solid rgba(0,0,0,.06); }
        .wpv__cover { padding: 1.6rem 1rem; text-align: center; display: flex; flex-direction: column; gap: .3rem; border-radius: 12px; margin: .7rem; }
        .wpv__photos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; padding: 0 .7rem; }
        .wpv__photos span { background: rgba(255,255,255,.8); border-radius: 8px; font-size: 22px; text-align: center; padding: .8rem 0; }
        .wpv__row { display: flex; gap: .5rem; padding: .7rem; }
        .wpv__btn { flex: 1; text-align: center; padding: .5rem; border-radius: 99px; font-weight: 700; font-size: 12.5px; }
        .wpv__block { margin: .4rem .7rem; background: rgba(255,255,255,.8); border-radius: 10px; padding: .7rem .8rem; display: flex; flex-direction: column; gap: .4rem; }
        .wpv__list { display: flex; flex-direction: column; gap: .25rem; opacity: .85; }
        .wpv__review { display: flex; flex-direction: column; gap: .15rem; }
        .wpv__map { margin: .4rem .7rem; background: rgba(255,255,255,.85); border: 1.5px dashed rgba(0,0,0,.15); border-radius: 10px; padding: 1.1rem; text-align: center; }
        .wpv__fakeInput { background: rgba(255,255,255,.9); border: 1px solid rgba(0,0,0,.1); border-radius: 7px; padding: .4rem .55rem; opacity: .7; }
        .wpv__footer { text-align: center; padding: .9rem; opacity: .7; margin-top: .5rem; background: rgba(255,255,255,.6); }
      `}</style>
    </div>
  );
}

/* ---------------- publish tab ---------------- */

function PublishTab({ draft, update }: { draft: WebsiteSettings; update: <K extends keyof WebsiteSettings>(k: K, v: WebsiteSettings[K]) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [domainInput, setDomainInput] = useState(draft.customDomain);
  const [verifying, setVerifying] = useState(false);
  const stats = useMemo(() => searchConsoleStats(draft.subdomain), [draft.subdomain]);

  const siteUrl = `${draft.subdomain}.megaboa.site`;
  const titleOver = draft.metaTitle.length > 60;
  const descOver = draft.metaDescription.length > 160;

  return (
    <div className="grid grid--2" style={{ marginTop: "1rem" }}>
      <div>
        {/* web address */}
        <div className="card">
          <div className="card__title">{t("website.webAddress")}</div>
          <p className="muted small" style={{ marginTop: "-.3rem" }}>{t("website.webAddressDesc")}</p>
          <div className="row" style={{ gap: ".5rem" }}>
            <input className="input" style={{ flex: 1 }} value={draft.subdomain} onChange={(e) => update("subdomain", e.target.value.replace(/[^a-z0-9-]/g, ""))} />
            <span className="muted small">.megaboa.site</span>
          </div>
          <div className="row row--between" style={{ marginTop: ".8rem" }}>
            <div>
              <b className="small">{siteUrl}</b>
              <div className="muted small">{draft.indexingEnabled ? t("website.indexingOn") : t("website.indexingOff")}</div>
            </div>
            <label className="row small" style={{ gap: ".4rem", cursor: "pointer" }}>
              <input type="checkbox" checked={draft.indexingEnabled} style={{ accentColor: "var(--brand)" }} onChange={(e) => update("indexingEnabled", e.target.checked)} />
              {t("website.allowIndexing")}
            </label>
          </div>
        </div>

        {/* custom domain */}
        <div className="card" style={{ marginTop: "1rem" }}>
          <div className="card__title">{t("website.ownDomain")}</div>
          <p className="muted small" style={{ marginTop: "-.3rem" }}>{t("website.ownDomainDesc")}</p>
          {draft.domainVerified ? (
            <div className="row row--between">
              <div>
                <b className="small" style={{ color: "var(--ds-main-green-dark)" }}>{t("website.domainConnected", { domain: draft.customDomain })}</b>
                <div className="muted small">{t("website.tlsActive")}</div>
              </div>
              <button className="btn btn--ghost btn--sm" onClick={() => { update("domainVerified", false); update("customDomain", ""); setDomainInput(""); toast(t("website.toastDomainDisconnected")); }}>
                {t("website.disconnect")}
              </button>
            </div>
          ) : (
            <>
              <div className="row" style={{ gap: ".5rem" }}>
                <input className="input" style={{ flex: 1 }} placeholder="www.yourdomain.com" value={domainInput} onChange={(e) => setDomainInput(e.target.value)} />
                <button
                  className="btn btn--brand"
                  disabled={verifying || domainInput.trim().length < 5}
                  onClick={() => {
                    setVerifying(true);
                    window.setTimeout(() => {
                      setVerifying(false);
                      update("customDomain", domainInput.trim());
                      update("domainVerified", true);
                      toast(t("website.toastDomainVerified"));
                    }, 1200);
                  }}
                >
                  {verifying ? t("website.verifyingCname") : t("website.verifyDomain")}
                </button>
              </div>
              <div className="wb__dns small muted" style={{ marginTop: ".7rem" }}>
                <b>{t("website.dnsTitle")}</b> {t("website.dnsBody1")} <code>www → sites.megaboa.io</code>{t("website.dnsBody2")}
              </div>
            </>
          )}
        </div>

        {/* SEO */}
        <div className="card" style={{ marginTop: "1rem" }}>
          <div className="card__title">{t("website.onGoogle")}</div>
          <p className="muted small" style={{ marginTop: "-.3rem" }}>
            {t("website.onGoogleDesc")}
          </p>
          <div className="field">
            <label>{t("website.labelTitle")}</label>
            <input className="input" value={draft.metaTitle} onChange={(e) => update("metaTitle", e.target.value)} />
            <div className={`wb__seoCounter ${titleOver ? "is-over" : ""}`}>{t("website.titleCounter", { n: draft.metaTitle.length })}</div>
          </div>
          <div className="field">
            <label>{t("website.labelDescription")}</label>
            <textarea className="textarea" rows={3} value={draft.metaDescription} onChange={(e) => update("metaDescription", e.target.value)} />
            <div className={`wb__seoCounter ${descOver ? "is-over" : ""}`}>{t("website.descCounter", { n: draft.metaDescription.length })}</div>
          </div>
          <div className="field">
            <label>{t("website.labelHeadCode")}</label>
            <textarea className="textarea" rows={3} value={draft.customHead} onChange={(e) => update("customHead", e.target.value)} placeholder="<!-- analytics, verification tags -->" style={{ fontFamily: "monospace", fontSize: 12.5 }} />
          </div>
        </div>
      </div>

      {/* search console */}
      <div>
        <div className="card" style={{ alignSelf: "start" }}>
          <div className="row row--between">
            <div className="card__title" style={{ margin: 0 }}>{t("website.searchConsole")}</div>
            <span className="badge badge--green">{t("website.connected")}</span>
          </div>
          <p className="muted small" style={{ marginTop: "-.2rem" }}>{t("website.last30")} <b>{siteUrl}</b>.</p>

          <div className="wb__statGrid">
            <div className="wb__stat"><span className="muted small">{t("website.statClicks")}</span><div><b>{stats.totalClicks}</b></div></div>
            <div className="wb__stat"><span className="muted small">{t("website.statImpressions")}</span><div><b>{stats.totalImpressions.toLocaleString()}</b></div></div>
            <div className="wb__stat"><span className="muted small">{t("website.statAvgPosition")}</span><div><b>{stats.avgPosition}</b></div></div>
          </div>

          <div className="wb__spark" title={t("website.dailyClicks")}>
            {stats.clicks.map((c, i) => (
              <i key={i} style={{ height: `${(c / Math.max(...stats.clicks)) * 100}%` }} />
            ))}
          </div>

          <div className="card__title" style={{ marginTop: "1rem" }}>{t("website.topQueries")}</div>
          <table className="ct__table">
            <thead><tr><th>{t("website.thQuery")}</th><th>{t("website.statClicks")}</th><th>{t("website.thImpr")}</th><th>{t("website.thPosition")}</th></tr></thead>
            <tbody>
              {stats.queries.map((q) => (
                <tr key={q.q}><td>{q.q}</td><td>{q.clicks}</td><td>{q.impr}</td><td>{q.pos}</td></tr>
              ))}
            </tbody>
          </table>

          <div className="card__title" style={{ marginTop: "1rem" }}>{t("website.topPages")}</div>
          <table className="ct__table">
            <thead><tr><th>{t("website.thPage")}</th><th>{t("website.statClicks")}</th><th>{t("website.thImpr")}</th><th>{t("website.thPosition")}</th></tr></thead>
            <tbody>
              {stats.pages.map((p) => (
                <tr key={p.p}><td>{p.p}</td><td>{p.clicks}</td><td>{p.impr}</td><td>{p.pos}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card" style={{ marginTop: "1rem" }}>
          <div className="card__title">{t("website.siteChecks")}</div>
          <div className="row" style={{ gap: ".5rem" }}>
            <button className="btn btn--soft btn--sm" onClick={() => toast(t("website.checkSpeedToast"))}>{t("website.checkSpeed")}</button>
            <button className="btn btn--soft btn--sm" onClick={() => toast(t("website.checkSchemaToast"))}>{t("website.checkSchema")}</button>
          </div>
          <p className="muted small" style={{ marginTop: ".6rem" }}>
            {t("website.scNote")}
          </p>
        </div>
      </div>

      <style>{`
        .wb__dns { background: var(--ds-primary-5); border-radius: var(--ds-corners); padding: .6rem .75rem; line-height: 1.5; }
        .wb__dns code { background: #14170f; color: #c9e6a4; padding: .1rem .4rem; border-radius: 5px; font-size: 11.5px; }
      `}</style>
    </div>
  );
}
