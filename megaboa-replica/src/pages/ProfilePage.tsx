import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetGbpProfile, apiSaveGbpProfile } from "../lib/visibilityApi";
import type { GbpBooking, GbpPhoto, GbpProfile, GbpService, SpecialHour } from "../types";
import { Spinner, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";

type Tab = "info" | "photos" | "hours" | "services" | "booking";

const TABS: { id: Tab; labelKey: string; descriptionKey: string }[] = [
  { id: "info", labelKey: "tabInfo", descriptionKey: "tabInfoDesc" },
  { id: "photos", labelKey: "tabPhotos", descriptionKey: "tabPhotosDesc" },
  { id: "hours", labelKey: "tabHours", descriptionKey: "tabHoursDesc" },
  { id: "services", labelKey: "tabServices", descriptionKey: "tabServicesDesc" },
  { id: "booking", labelKey: "tabBooking", descriptionKey: "tabBookingDesc" },
];

const PHOTO_CATEGORIES = ["Cover", "Profile", "Exterior", "Interior", "Food & drink", "Menu", "Team", "Additional"];
const PHOTO_EMOJIS = ["🌇", "👤", "🏪", "🪑", "☕", "📋", "👨‍🍳", "✨"];
const BOOKING_TYPES: { value: string; key: string }[] = [
  { value: "Appointment", key: "bookingTypeAppointment" },
  { value: "Online Appointment", key: "bookingTypeOnlineAppointment" },
  { value: "Dining Reservation", key: "bookingTypeDiningReservation" },
  { value: "Food Ordering", key: "bookingTypeFoodOrdering" },
  { value: "Food Delivery", key: "bookingTypeFoodDelivery" },
  { value: "Food Takeout", key: "bookingTypeFoodTakeout" },
  { value: "Shop Online", key: "bookingTypeShopOnline" },
];

/** Stored actionType → translation key (null when the value is unknown). */
function bookingTypeKey(value: string): string | null {
  return BOOKING_TYPES.find((bt) => bt.value === value)?.key ?? null;
}

export default function ProfilePage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["gbp"], queryFn: apiGetGbpProfile });
  const [draft, setDraft] = useState<GbpProfile | null>(null);
  const [tab, setTab] = useState<Tab>("info");

  useEffect(() => {
    if (data && !draft) setDraft(data);
  }, [data, draft]);

  const saveMutation = useMutation({
    mutationFn: apiSaveGbpProfile,
    onSuccess: (saved) => {
      queryClient.setQueryData(["gbp"], saved);
      toast(t("profile.toastSaved"));
    },
  });

  if (isLoading || !draft) return <Spinner label={t("profile.loading")} />;

  const dirty = JSON.stringify(draft) !== JSON.stringify(data);

  function update(patch: Partial<GbpProfile>) {
    setDraft((d) => (d ? { ...d, ...patch } : d));
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("profile.title")}</h1>
          <p className="muted">{t("profile.subtitle")}</p>
        </div>
        <button
          className="btn btn--brand"
          disabled={!dirty || saveMutation.isPending}
          onClick={() => saveMutation.mutate(draft)}
        >
          {saveMutation.isPending ? t("profile.publishing") : dirty ? t("profile.publishChanges") : t("profile.upToDate")}
        </button>
      </div>

      <div className="tabs">
        {TABS.map((tabItem) => (
          <button key={tabItem.id} className={`tabs__tab ${tab === tabItem.id ? "is-active" : ""}`} onClick={() => setTab(tabItem.id)}>
            {t(`profile.${tabItem.labelKey}`)}
          </button>
        ))}
      </div>

      <p className="muted small" style={{ margin: "0.7rem 0 1rem" }}>
        {t(`profile.${TABS.find((x) => x.id === tab)?.descriptionKey}`)}
      </p>

      {tab === "info" && (
        <div className="grid grid--2">
          <div className="card">
            <div className="card__title">{t("profile.infoTitle")}</div>
            <div className="ct__form" style={{ marginTop: 0 }}>
              <div className="field"><label>{t("profile.labelBusinessName")}</label>
                <input className="input" value={draft.info.businessName} onChange={(e) => update({ info: { ...draft.info, businessName: e.target.value } })} /></div>
              <div className="field"><label>{t("profile.labelCategory")}</label>
                <input className="input" value={draft.info.primaryCategory} onChange={(e) => update({ info: { ...draft.info, primaryCategory: e.target.value } })} /></div>
              <div className="field"><label>{t("profile.labelDescription")}</label>
                <textarea className="textarea" rows={4} value={draft.info.description} onChange={(e) => update({ info: { ...draft.info, description: e.target.value } })} /></div>
              <div className="field"><label>{t("profile.labelPhone")}</label>
                <input className="input" value={draft.info.phoneNumber} onChange={(e) => update({ info: { ...draft.info, phoneNumber: e.target.value } })} /></div>
              <div className="field"><label>{t("profile.labelWebsite")}</label>
                <input className="input" value={draft.info.websiteUri} onChange={(e) => update({ info: { ...draft.info, websiteUri: e.target.value } })} /></div>
            </div>
          </div>

          <div className="card">
            <div className="card__title">{t("profile.addressTitle")}</div>
            <div className="ct__form" style={{ marginTop: 0 }}>
              <div className="field"><label>{t("profile.labelStreet")}</label>
                <input className="input" value={draft.info.addressLines} onChange={(e) => update({ info: { ...draft.info, addressLines: e.target.value } })} />
                <p className="muted small">{t("profile.addressHint")}</p>
              </div>
              <div className="row" style={{ gap: "0.7rem" }}>
                <div className="field" style={{ flex: 1 }}><label>{t("profile.labelCity")}</label>
                  <input className="input" value={draft.info.locality} onChange={(e) => update({ info: { ...draft.info, locality: e.target.value } })} /></div>
                <div className="field" style={{ width: 110 }}><label>{t("profile.labelState")}</label>
                  <input className="input" value={draft.info.region} onChange={(e) => update({ info: { ...draft.info, region: e.target.value } })} /></div>
                <div className="field" style={{ width: 110 }}><label>{t("profile.labelPostal")}</label>
                  <input className="input" value={draft.info.postalCode} onChange={(e) => update({ info: { ...draft.info, postalCode: e.target.value } })} /></div>
              </div>
              <div className="field"><label>{t("profile.labelCountry")}</label>
                <input className="input" value={draft.info.country} onChange={(e) => update({ info: { ...draft.info, country: e.target.value } })} /></div>
            </div>

            <div className="gbp__advice">
              <b className="small">{t("profile.adviceTitle")}</b>
              <p className="muted small" style={{ margin: ".25rem 0 0" }}>
                {t("profile.adviceInfo")}
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === "photos" && (
        <div className="card">
          <div className="row row--between">
            <div className="card__title" style={{ margin: 0 }}>{t("profile.photosTitle")}</div>
            <button
              className="btn btn--brand btn--sm"
              onClick={() => {
                const idx = draft.photos.length % PHOTO_CATEGORIES.length;
                const photo: GbpPhoto = {
                  id: `p_${Date.now()}`,
                  category: PHOTO_CATEGORIES[idx],
                  emoji: PHOTO_EMOJIS[idx],
                  addedAt: new Date().toISOString().slice(0, 10),
                };
                update({ photos: [photo, ...draft.photos] });
                toast(t("profile.photoToast"));
              }}
            >
              {t("profile.addPhotos")}
            </button>
          </div>
          <p className="muted small">{t("profile.photoSpecs")}</p>
          <div className="gbp__photos">
            {draft.photos.map((p) => (
              <div key={p.id} className="gbp__photo">
                <span style={{ fontSize: 34 }}>{p.emoji}</span>
                <b className="small">{p.category}</b>
                <span className="muted" style={{ fontSize: 11 }}>{p.addedAt}</span>
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={() => update({ photos: draft.photos.filter((x) => x.id !== p.id) })}
                >
                  {t("common.delete")}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "hours" && (
        <div className="grid grid--2">
          <div className="card">
            <div className="card__title">{t("profile.regularHours")}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: ".55rem" }}>
              {draft.hours.map((h, i) => (
                <div key={h.day} className="gbp__hourRow">
                  <b className="small" style={{ width: 92 }}>{h.day}</b>
                  <label className="row small" style={{ gap: ".35rem" }}>
                    <input
                      type="checkbox"
                      checked={!h.closed}
                      style={{ accentColor: "var(--brand)" }}
                      onChange={(e) => {
                        const hours = [...draft.hours];
                        hours[i] = { ...h, closed: !e.target.checked };
                        update({ hours });
                      }}
                    />
                    {h.closed ? t("profile.closed") : t("profile.open")}
                  </label>
                  {!h.closed && (
                    <>
                      <input
                        className="input" type="time" value={h.open} style={{ width: 118 }}
                        onChange={(e) => { const hours = [...draft.hours]; hours[i] = { ...h, open: e.target.value }; update({ hours }); }}
                      />
                      <span className="muted">–</span>
                      <input
                        className="input" type="time" value={h.close} style={{ width: 118 }}
                        onChange={(e) => { const hours = [...draft.hours]; hours[i] = { ...h, close: e.target.value }; update({ hours }); }}
                      />
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="row row--between">
              <div className="card__title" style={{ margin: 0 }}>{t("profile.specialHours")}</div>
              <button
                className="btn btn--soft btn--sm"
                onClick={() => {
                  const sh: SpecialHour = { id: `sh_${Date.now()}`, date: "", closed: true, open: "00:00", close: "00:00" };
                  update({ specialHours: [...draft.specialHours, sh] });
                }}
              >
                {t("profile.addSpecialHour")}
              </button>
            </div>
            {draft.specialHours.length === 0 ? (
              <p className="muted small">{t("profile.noSpecialHours")}</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: ".55rem" }}>
                {draft.specialHours.map((s, i) => (
                  <div key={s.id} className="gbp__hourRow">
                    <input
                      className="input" type="date" value={s.date} style={{ width: 150 }}
                      onChange={(e) => { const list = [...draft.specialHours]; list[i] = { ...s, date: e.target.value }; update({ specialHours: list }); }}
                    />
                    <select
                      className="select" value={s.closed ? "closed" : "open"} style={{ width: 110 }}
                      onChange={(e) => { const list = [...draft.specialHours]; list[i] = { ...s, closed: e.target.value === "closed" }; update({ specialHours: list }); }}
                    >
                      <option value="open">{t("profile.open")}</option>
                      <option value="closed">{t("profile.closed")}</option>
                    </select>
                    {!s.closed && (
                      <>
                        <input className="input" type="time" value={s.open} style={{ width: 118 }}
                          onChange={(e) => { const list = [...draft.specialHours]; list[i] = { ...s, open: e.target.value }; update({ specialHours: list }); }} />
                        <span className="muted">–</span>
                        <input className="input" type="time" value={s.close} style={{ width: 118 }}
                          onChange={(e) => { const list = [...draft.specialHours]; list[i] = { ...s, close: e.target.value }; update({ specialHours: list }); }} />
                      </>
                    )}
                    <button
                      className="btn btn--ghost btn--sm"
                      style={{ marginLeft: "auto" }}
                      onClick={() => update({ specialHours: draft.specialHours.filter((x) => x.id !== s.id) })}
                    >
                      {t("common.remove")}
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="gbp__advice">
              <b className="small">{t("profile.adviceTitle")}</b>
              <p className="muted small" style={{ margin: ".25rem 0 0" }}>
                {t("profile.adviceSpecial")}
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === "services" && (
        <ServicesTab draft={draft} update={update} />
      )}

      {tab === "booking" && (
        <BookingTab draft={draft} update={update} />
      )}

      <style>{`
        .gbp__advice { margin-top: 1.1rem; background: var(--brand-tint); border: 1px solid rgba(106,158,46,.3); border-radius: var(--ds-corners); padding: .75rem .9rem; }
        .gbp__photos { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: .8rem; margin-top: .9rem; }
        .gbp__photo { display: flex; flex-direction: column; align-items: center; gap: .3rem; border: 1px solid var(--ds-main-border); border-radius: var(--ds-corners); padding: 1rem .6rem .7rem; background: var(--ds-primary-5); }
        .gbp__hourRow { display: flex; align-items: center; gap: .55rem; flex-wrap: wrap; border: 1px solid var(--ds-primary-5); border-radius: var(--ds-corners); padding: .45rem .6rem; }
        @media (max-width: 900px) { .grid--2 { grid-template-columns: 1fr !important; } }
      `}</style>
    </div>
  );
}

/* ---------------- services ---------------- */

function ServicesTab({ draft, update }: { draft: GbpProfile; update: (p: Partial<GbpProfile>) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [editing, setEditing] = useState<GbpService | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  return (
    <div className="card">
      <div className="row row--between">
        <div className="card__title" style={{ margin: 0 }}>{t("profile.servicesTitle")}</div>
        <button
          className="btn btn--brand btn--sm"
          onClick={() => setEditing({ id: `s_${Date.now()}`, displayName: "", description: "", price: "", pricingType: "No Price" })}
        >
          {t("profile.newService")}
        </button>
      </div>

      {draft.services.length === 0 ? (
        <p className="muted small">{t("profile.noServices")}</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: ".6rem" }}>
          {draft.services.map((s) => (
            <div key={s.id} className="gbp__hourRow" style={{ justifyContent: "space-between" }}>
              <div>
                <b className="small">{s.displayName}</b>
                <div className="muted small">{s.description}</div>
              </div>
              <div className="row" style={{ gap: ".4rem" }}>
                <span className="badge badge--brand">
                  {s.pricingType === "No Price" ? t("profile.pricingNoPrice") : s.pricingType === "Free" ? t("profile.pricingFree") : `$${s.price}`}
                </span>
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing({ ...s })}>{t("common.edit")}</button>
                {deleteId === s.id ? (
                  <span className="row" style={{ gap: ".3rem" }}>
                    <button className="btn btn--danger btn--sm" onClick={() => { update({ services: draft.services.filter((x) => x.id !== s.id) }); setDeleteId(null); toast(t("profile.toastServiceDeleted")); }}>{t("common.yes")}</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.no")}</button>
                  </span>
                ) : (
                  <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(s.id)}>{t("common.delete")}</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Overlay onClose={() => setEditing(null)}>
          <h2 style={{ fontSize: 19 }}>{draft.services.some((s) => s.id === editing.id) ? t("profile.editService") : t("profile.newServiceTitle")}</h2>
          <p className="muted small">{t("profile.serviceOverlayDesc")}</p>
          <div className="ct__form">
            <div className="field"><label>{t("profile.labelServiceName")}</label>
              <input className="input" value={editing.displayName} onChange={(e) => setEditing({ ...editing, displayName: e.target.value })} placeholder={t("profile.placeholderServiceName")} autoFocus /></div>
            <div className="field"><label>{t("profile.labelServiceDesc")}</label>
              <textarea className="textarea" rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder={t("profile.placeholderServiceDesc")} /></div>
            <div className="row" style={{ gap: ".7rem" }}>
              <div className="field" style={{ width: 170 }}>
                <label>{t("profile.labelPricing")}</label>
                <select className="select" value={editing.pricingType} onChange={(e) => setEditing({ ...editing, pricingType: e.target.value as GbpService["pricingType"] })}>
                  <option value="No Price">{t("profile.pricingNoPrice")}</option>
                  <option value="Free">{t("profile.pricingFree")}</option>
                  <option value="Fixed">{t("profile.pricingFixed")}</option>
                </select>
              </div>
              {editing.pricingType === "Fixed" && (
                <div className="field" style={{ flex: 1 }}>
                  <label>{t("profile.labelPrice")}</label>
                  <input className="input" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} placeholder={t("profile.placeholderPrice")} />
                </div>
              )}
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={editing.displayName.trim().length === 0}
              onClick={() => {
                update({ services: draft.services.some((s) => s.id === editing.id) ? draft.services.map((s) => (s.id === editing.id ? editing : s)) : [...draft.services, editing] });
                setEditing(null);
                toast(t("profile.toastServiceSaved"));
              }}
            >
              {t("profile.saveService")}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

/* ---------------- booking ---------------- */

function BookingTab({ draft, update }: { draft: GbpProfile; update: (p: Partial<GbpProfile>) => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [editing, setEditing] = useState<GbpBooking | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  return (
    <div className="card">
      <div className="row row--between">
        <div className="card__title" style={{ margin: 0 }}>{t("profile.bookingTitle")}</div>
        <button
          className="btn btn--brand btn--sm"
          onClick={() => setEditing({ id: `b_${Date.now()}`, bookingUrl: "", actionType: "Appointment", isPreferred: false })}
        >
          {t("profile.newBooking")}
        </button>
      </div>

      {draft.bookings.length === 0 ? (
        <p className="muted small">{t("profile.noBookings")}</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: ".6rem" }}>
          {draft.bookings.map((b) => (
            <div key={b.id} className="gbp__hourRow" style={{ justifyContent: "space-between" }}>
              <div>
                <b className="small">
                  {bookingTypeKey(b.actionType) ? t(`profile.${bookingTypeKey(b.actionType)}`) : b.actionType}
                  {b.isPreferred && <span className="badge badge--green" style={{ marginLeft: 6 }}>{t("profile.featured")}</span>}
                </b>
                <div className="muted small" style={{ wordBreak: "break-all" }}>{b.bookingUrl}</div>
              </div>
              <div className="row" style={{ gap: ".4rem" }}>
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={() =>
                    update({
                      bookings: draft.bookings.map((x) => ({ ...x, isPreferred: x.id === b.id ? !b.isPreferred : false })),
                    })
                  }
                >
                  {b.isPreferred ? t("profile.unfeature") : t("profile.makePreferred")}
                </button>
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing({ ...b })}>{t("common.edit")}</button>
                {deleteId === b.id ? (
                  <span className="row" style={{ gap: ".3rem" }}>
                    <button className="btn btn--danger btn--sm" onClick={() => { update({ bookings: draft.bookings.filter((x) => x.id !== b.id) }); setDeleteId(null); toast(t("profile.toastBookingDeleted")); }}>{t("common.yes")}</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.no")}</button>
                  </span>
                ) : (
                  <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(b.id)}>{t("common.delete")}</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="muted small" style={{ marginTop: ".8rem" }}>
        {t("profile.preferredNote")}
      </p>

      {editing && (
        <Overlay onClose={() => setEditing(null)}>
          <h2 style={{ fontSize: 19 }}>{draft.bookings.some((b) => b.id === editing.id) ? t("profile.editBooking") : t("profile.newBookingTitle")}</h2>
          <p className="muted small">{t("profile.bookingOverlayDesc")}</p>
          <div className="ct__form">
            <div className="field"><label>{t("profile.labelBookingUrl")}</label>
              <input className="input" value={editing.bookingUrl} onChange={(e) => setEditing({ ...editing, bookingUrl: e.target.value })} placeholder="https://" autoFocus /></div>
            <div className="field"><label>{t("profile.labelBookingType")}</label>
              <select className="select" value={editing.actionType} onChange={(e) => setEditing({ ...editing, actionType: e.target.value })}>
                {BOOKING_TYPES.map((bt) => <option key={bt.value} value={bt.value}>{t(`profile.${bt.key}`)}</option>)}
              </select></div>
            <label className="row lk__toggle" style={{ gap: ".6rem" }}>
              <input type="checkbox" checked={editing.isPreferred} style={{ accentColor: "var(--brand)" }}
                onChange={(e) => setEditing({ ...editing, isPreferred: e.target.checked })} />
              <span className="small" style={{ fontWeight: 600 }}>{t("profile.preferredToggle")}</span>
            </label>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={editing.bookingUrl.trim().length < 8}
              onClick={() => {
                update({
                  bookings: draft.bookings.some((b) => b.id === editing.id)
                    ? draft.bookings.map((b) => (b.id === editing.id ? editing : b))
                    : editing.isPreferred
                      ? [...draft.bookings.map((b) => ({ ...b, isPreferred: false })), editing]
                      : [...draft.bookings, editing],
                });
                setEditing(null);
                toast(t("profile.toastBookingSaved"));
              }}
            >
              {t("profile.saveBooking")}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
