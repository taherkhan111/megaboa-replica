import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGetGbpProfile, apiSaveGbpProfile } from "../lib/visibilityApi";
import type { GbpBooking, GbpPhoto, GbpProfile, GbpService, SpecialHour } from "../types";
import { Spinner, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";

type Tab = "info" | "photos" | "hours" | "services" | "booking";

const TABS: { id: Tab; label: string; description: string }[] = [
  { id: "info", label: "Info", description: "Edit your business's key profile details" },
  { id: "photos", label: "Photos", description: "Manage and update your business photos" },
  { id: "hours", label: "Hours", description: "Regular and special opening hours" },
  { id: "services", label: "Services", description: "Manage and display the services your business offers" },
  { id: "booking", label: "Booking", description: "Manage booking links so customers can book directly from Google" },
];

const PHOTO_CATEGORIES = ["Cover", "Profile", "Exterior", "Interior", "Food & drink", "Menu", "Team", "Additional"];
const PHOTO_EMOJIS = ["🌇", "👤", "🏪", "🪑", "☕", "📋", "👨‍🍳", "✨"];
const BOOKING_TYPES = ["Appointment", "Online Appointment", "Dining Reservation", "Food Ordering", "Food Delivery", "Food Takeout", "Shop Online"];

export default function ProfilePage() {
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
      toast("Information updated successfully — changes appear on Google within 10 minutes");
    },
  });

  if (isLoading || !draft) return <Spinner label="Loading profile…" />;

  const dirty = JSON.stringify(draft) !== JSON.stringify(data);

  function update(patch: Partial<GbpProfile>) {
    setDraft((d) => (d ? { ...d, ...patch } : d));
  }

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Profile</h1>
          <p className="muted">Google Business Profile editor — what customers see when they find you on Google.</p>
        </div>
        <button
          className="btn btn--brand"
          disabled={!dirty || saveMutation.isPending}
          onClick={() => saveMutation.mutate(draft)}
        >
          {saveMutation.isPending ? "Publishing…" : dirty ? "Publish changes" : "Up to date ✓"}
        </button>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tabs__tab ${tab === t.id ? "is-active" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <p className="muted small" style={{ margin: "0.7rem 0 1rem" }}>
        {TABS.find((t) => t.id === tab)?.description}
      </p>

      {tab === "info" && (
        <div className="grid grid--2">
          <div className="card">
            <div className="card__title">Business information</div>
            <div className="ct__form" style={{ marginTop: 0 }}>
              <div className="field"><label>Business Name</label>
                <input className="input" value={draft.info.businessName} onChange={(e) => update({ info: { ...draft.info, businessName: e.target.value } })} /></div>
              <div className="field"><label>Category</label>
                <input className="input" value={draft.info.primaryCategory} onChange={(e) => update({ info: { ...draft.info, primaryCategory: e.target.value } })} /></div>
              <div className="field"><label>Description</label>
                <textarea className="textarea" rows={4} value={draft.info.description} onChange={(e) => update({ info: { ...draft.info, description: e.target.value } })} /></div>
              <div className="field"><label>Phone number</label>
                <input className="input" value={draft.info.phoneNumber} onChange={(e) => update({ info: { ...draft.info, phoneNumber: e.target.value } })} /></div>
              <div className="field"><label>Website</label>
                <input className="input" value={draft.info.websiteUri} onChange={(e) => update({ info: { ...draft.info, websiteUri: e.target.value } })} /></div>
            </div>
          </div>

          <div className="card">
            <div className="card__title">Address</div>
            <div className="ct__form" style={{ marginTop: 0 }}>
              <div className="field"><label>Street address</label>
                <input className="input" value={draft.info.addressLines} onChange={(e) => update({ info: { ...draft.info, addressLines: e.target.value } })} />
                <p className="muted small">You can't edit the address here — update it directly on your Google Business Profile.</p>
              </div>
              <div className="row" style={{ gap: "0.7rem" }}>
                <div className="field" style={{ flex: 1 }}><label>City</label>
                  <input className="input" value={draft.info.locality} onChange={(e) => update({ info: { ...draft.info, locality: e.target.value } })} /></div>
                <div className="field" style={{ width: 110 }}><label>State</label>
                  <input className="input" value={draft.info.region} onChange={(e) => update({ info: { ...draft.info, region: e.target.value } })} /></div>
                <div className="field" style={{ width: 110 }}><label>Postal code</label>
                  <input className="input" value={draft.info.postalCode} onChange={(e) => update({ info: { ...draft.info, postalCode: e.target.value } })} /></div>
              </div>
              <div className="field"><label>Country</label>
                <input className="input" value={draft.info.country} onChange={(e) => update({ info: { ...draft.info, country: e.target.value } })} /></div>
            </div>

            <div className="gbp__advice">
              <b className="small">Our Advice</b>
              <p className="muted small" style={{ margin: ".25rem 0 0" }}>
                Keeping this section up to date is essential for building trust and credibility with potential
                customers who discover your business on Google.
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === "photos" && (
        <div className="card">
          <div className="row row--between">
            <div className="card__title" style={{ margin: 0 }}>Photos</div>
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
                toast("Photo uploaded — it will be updated in 10 minutes");
              }}
            >
              + Add photos
            </button>
          </div>
          <p className="muted small">JPEG/JPG/PNG, min. 10KB, max. 5MB, min. 250x250, max. 8000x8000.</p>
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
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "hours" && (
        <div className="grid grid--2">
          <div className="card">
            <div className="card__title">Regular Hours</div>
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
                    {h.closed ? "Closed" : "Open"}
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
              <div className="card__title" style={{ margin: 0 }}>Special Hours</div>
              <button
                className="btn btn--soft btn--sm"
                onClick={() => {
                  const sh: SpecialHour = { id: `sh_${Date.now()}`, date: "", closed: true, open: "00:00", close: "00:00" };
                  update({ specialHours: [...draft.specialHours, sh] });
                }}
              >
                + Add Special Hour
              </button>
            </div>
            {draft.specialHours.length === 0 ? (
              <p className="muted small">No special hours — holidays and one-off closures go here.</p>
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
                      <option value="open">Open</option>
                      <option value="closed">Closed</option>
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
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="gbp__advice">
              <b className="small">Our Advice</b>
              <p className="muted small" style={{ margin: ".25rem 0 0" }}>
                Updating your special hours ensures customers always know when you're open during holidays or
                one-off events.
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
  const toast = useToast();
  const [editing, setEditing] = useState<GbpService | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  return (
    <div className="card">
      <div className="row row--between">
        <div className="card__title" style={{ margin: 0 }}>Services</div>
        <button
          className="btn btn--brand btn--sm"
          onClick={() => setEditing({ id: `s_${Date.now()}`, displayName: "", description: "", price: "", pricingType: "No Price" })}
        >
          + New service
        </button>
      </div>

      {draft.services.length === 0 ? (
        <p className="muted small">No services yet — add what you offer to showcase on Google.</p>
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
                  {s.pricingType === "No Price" ? "No Price" : s.pricingType === "Free" ? "Free" : `$${s.price}`}
                </span>
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing({ ...s })}>Edit</button>
                {deleteId === s.id ? (
                  <span className="row" style={{ gap: ".3rem" }}>
                    <button className="btn btn--danger btn--sm" onClick={() => { update({ services: draft.services.filter((x) => x.id !== s.id) }); setDeleteId(null); toast("Service deleted"); }}>Yes</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>No</button>
                  </span>
                ) : (
                  <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(s.id)}>Delete</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Overlay onClose={() => setEditing(null)}>
          <h2 style={{ fontSize: 19 }}>{draft.services.some((s) => s.id === editing.id) ? "Edit service" : "New service"}</h2>
          <p className="muted small">Add a service to your business profile to showcase what you offer to potential customers on Google.</p>
          <div className="ct__form">
            <div className="field"><label>Service Name</label>
              <input className="input" value={editing.displayName} onChange={(e) => setEditing({ ...editing, displayName: e.target.value })} placeholder="Enter the service name" autoFocus /></div>
            <div className="field"><label>Service Description</label>
              <textarea className="textarea" rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="Enter a service description" /></div>
            <div className="row" style={{ gap: ".7rem" }}>
              <div className="field" style={{ width: 170 }}>
                <label>Pricing</label>
                <select className="select" value={editing.pricingType} onChange={(e) => setEditing({ ...editing, pricingType: e.target.value as GbpService["pricingType"] })}>
                  <option>No Price</option><option>Free</option><option>Fixed</option>
                </select>
              </div>
              {editing.pricingType === "Fixed" && (
                <div className="field" style={{ flex: 1 }}>
                  <label>Price (USD)</label>
                  <input className="input" value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} placeholder="Enter service price" />
                </div>
              )}
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={editing.displayName.trim().length === 0}
              onClick={() => {
                update({ services: draft.services.some((s) => s.id === editing.id) ? draft.services.map((s) => (s.id === editing.id ? editing : s)) : [...draft.services, editing] });
                setEditing(null);
                toast("Service saved — publish to push it to Google");
              }}
            >
              Save service
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

/* ---------------- booking ---------------- */

function BookingTab({ draft, update }: { draft: GbpProfile; update: (p: Partial<GbpProfile>) => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState<GbpBooking | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  return (
    <div className="card">
      <div className="row row--between">
        <div className="card__title" style={{ margin: 0 }}>Booking links</div>
        <button
          className="btn btn--brand btn--sm"
          onClick={() => setEditing({ id: `b_${Date.now()}`, bookingUrl: "", actionType: "Appointment", isPreferred: false })}
        >
          + New booking
        </button>
      </div>

      {draft.bookings.length === 0 ? (
        <p className="muted small">No booking links — let customers book directly from Google.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: ".6rem" }}>
          {draft.bookings.map((b) => (
            <div key={b.id} className="gbp__hourRow" style={{ justifyContent: "space-between" }}>
              <div>
                <b className="small">
                  {b.actionType}
                  {b.isPreferred && <span className="badge badge--green" style={{ marginLeft: 6 }}>Featured</span>}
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
                  {b.isPreferred ? "Unfeature" : "Make preferred"}
                </button>
                <button className="btn btn--ghost btn--sm" onClick={() => setEditing({ ...b })}>Edit</button>
                {deleteId === b.id ? (
                  <span className="row" style={{ gap: ".3rem" }}>
                    <button className="btn btn--danger btn--sm" onClick={() => { update({ bookings: draft.bookings.filter((x) => x.id !== b.id) }); setDeleteId(null); toast("Booking link deleted"); }}>Yes</button>
                    <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>No</button>
                  </span>
                ) : (
                  <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(b.id)}>Delete</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="muted small" style={{ marginTop: ".8rem" }}>
        Only one link can be marked as preferred — it's labeled “Featured activity” and shown at the top of your
        booking links on Google.
      </p>

      {editing && (
        <Overlay onClose={() => setEditing(null)}>
          <h2 style={{ fontSize: 19 }}>{draft.bookings.some((b) => b.id === editing.id) ? "Edit booking" : "New booking"}</h2>
          <p className="muted small">Add a booking link so customers can book your services directly from Google.</p>
          <div className="ct__form">
            <div className="field"><label>Booking URL</label>
              <input className="input" value={editing.bookingUrl} onChange={(e) => setEditing({ ...editing, bookingUrl: e.target.value })} placeholder="https://" autoFocus /></div>
            <div className="field"><label>Booking Type</label>
              <select className="select" value={editing.actionType} onChange={(e) => setEditing({ ...editing, actionType: e.target.value })}>
                {BOOKING_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select></div>
            <label className="row lk__toggle" style={{ gap: ".6rem" }}>
              <input type="checkbox" checked={editing.isPreferred} style={{ accentColor: "var(--brand)" }}
                onChange={(e) => setEditing({ ...editing, isPreferred: e.target.checked })} />
              <span className="small" style={{ fontWeight: 600 }}>Preferred link (shown as Featured)</span>
            </label>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditing(null)}>Cancel</button>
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
                toast("Booking link saved — publish to push it to Google");
              }}
            >
              Save booking
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
