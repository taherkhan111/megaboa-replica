import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiGetLimits,
  apiGetLocationsEx,
  apiRemoveLocationEx,
  apiUpdateLocationEx,
  locationIdFor,
} from "../../lib/settingsApi";
import type { LocationsEx } from "../../lib/settingsApi";
import { useAuth, useActiveBusiness } from "../../store/auth";
import { Overlay } from "../ContactsPage";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, CopyButton, Toggle } from "./common";

/**
 * Settings → Locations: "Your Locations" sidebar, add-location flow
 * (plan-gated by the plan's location limit), the channel/integration
 * matrix per location, copyable Location ID, edit and delete.
 */

export default function LocationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const business = useActiveBusiness();
  const updateBusiness = useAuth((s) => s.updateBusiness);

  const { data: planData, isLoading: planLoading } = useQuery({
    queryKey: ["settings", "limits"],
    queryFn: apiGetLimits,
  });
  const { data: ex, isLoading: exLoading } = useQuery({
    queryKey: ["settings", "locationsEx"],
    queryFn: apiGetLocationsEx,
  });

  const [selected, setSelected] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [maxDialog, setMaxDialog] = useState(false);
  const [editName, setEditName] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleteChecked, setDeleteChecked] = useState(false);

  const locations = business?.locations ?? [];
  const current = locations[Math.min(selected, Math.max(0, locations.length - 1))];
  const plan = planData?.plan;
  const atLimit = plan ? locations.length >= plan.locationLimit : false;

  const addLocation = useMutation({
    mutationFn: async (name: string) => {
      if (!business) throw new Error("no business");
      updateBusiness(business.id, { locations: [...business.locations, name] });
      return name;
    },
    onSuccess: (name) => {
      setSelected(locations.length);
      setAddOpen(false);
      setNewName("");
      queryClient.invalidateQueries({ queryKey: ["settings", "locationsEx"] });
      toast(`${name} added`);
    },
  });

  const removeLocation = useMutation({
    mutationFn: async (name: string) => {
      if (!business) throw new Error("no business");
      updateBusiness(business.id, { locations: business.locations.filter((l) => l !== name) });
      await apiRemoveLocationEx(name);
      return name;
    },
    onSuccess: () => {
      setDeleteTarget(null);
      setDeleteChecked(false);
      queryClient.invalidateQueries({ queryKey: ["settings", "locationsEx"] });
      toast("Location deleted successfully");
    },
  });

  const saveName = useMutation({
    mutationFn: async ({ from, to }: { from: string; to: string }) => {
      if (!business) throw new Error("no business");
      updateBusiness(business.id, { locations: business.locations.map((l) => (l === from ? to : l)) });
      await apiRemoveLocationEx(from);
      await apiUpdateLocationEx(to, { id: locationIdFor(to) });
      return to;
    },
    onSuccess: () => {
      setEditName(null);
      queryClient.invalidateQueries({ queryKey: ["settings", "locationsEx"] });
      toast("Updated location successfully");
    },
  });

  const updateEx = useMutation({
    mutationFn: ({ name, patch }: { name: string; patch: Parameters<typeof apiUpdateLocationEx>[1] }) =>
      apiUpdateLocationEx(name, patch),
    onSuccess: (next: LocationsEx) => {
      queryClient.setQueryData(["settings", "locationsEx"], next);
    },
  });

  if (planLoading || exLoading || !plan || !ex || !business) {
    return <Spinner label="Loading locations…" />;
  }

  function tryAdd() {
    const name = newName.trim();
    if (name.length < 2) return toast("Enter a location name.");
    if (locations.includes(name)) return toast("That location already exists.");
    addLocation.mutate(name);
  }

  const extra = current ? ex[current] : undefined;

  return (
    <div>
      <PageHead
        title="Locations"
        description={`Your plan allows up to ${plan.locationLimit} location${plan.locationLimit > 1 ? "s" : ""}.`}
      />

      <div className="loc" style={{ display: "grid", gridTemplateColumns: "240px minmax(0, 1fr)", gap: "1.2rem", alignItems: "start" }}>
        {/* sidebar */}
        <aside className="card" style={{ padding: ".8rem" }}>
          <div className="row row--between" style={{ marginBottom: ".5rem" }}>
            <b className="small">Your Locations</b>
            <span className="badge">{locations.length}/{plan.locationLimit}</span>
          </div>

          <div style={{ display: "grid", gap: ".2rem" }}>
            {locations.map((loc, i) => (
              <button
                key={loc}
                className={`stg__link ${i === selected ? "is-active" : ""}`}
                style={{ background: i === selected ? "var(--brand-tint)" : undefined, color: i === selected ? "var(--brand-dark)" : undefined }}
                onClick={() => setSelected(i)}
              >
                {loc}
              </button>
            ))}
            {locations.length === 0 && <span className="small muted" style={{ padding: ".4rem" }}>No locations found</span>}
          </div>

          <button
            className="btn btn--ghost btn--sm"
            style={{ width: "100%", marginTop: ".7rem", opacity: atLimit ? 0.6 : 1 }}
            title={
              atLimit
                ? "You’ve reached the maximum number of locations allowed by your subscription plan. To add a new location, open your billing portal and increase the quantity of locations in your subscription. Once updated, you’ll be able to add more locations."
                : "Add a New Location"
            }
            onClick={() => (atLimit ? setMaxDialog(true) : setAddOpen(true))}
          >
            {atLimit ? "You can’t add more locations" : "+ Add location"}
          </button>
        </aside>

        {/* location card */}
        {current ? (
          <div className="card">
            <div className="row row--between wrap" style={{ gap: ".6rem" }}>
              <div>
                <div className="card__title" style={{ margin: 0 }}>{current}</div>
                <div className="small muted">{business.name}</div>
              </div>
              <div className="row" style={{ gap: ".5rem" }}>
                <CopyButton
                  text={extra?.id ?? locationIdFor(current)}
                  label="Copy Location ID"
                  toastLabel={`Location ID for ${current} copied`}
                />
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setEditName(current);
                    setEditValue(current);
                  }}
                >
                  Edit
                </button>
                <button
                  className="btn btn--ghost btn--sm"
                  style={{ color: "var(--ds-danger)" }}
                  onClick={() => {
                    setDeleteTarget(current);
                    setDeleteChecked(false);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>

            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", marginTop: "1rem" }}>
              {/* Review sites */}
              <div style={{ border: "1px solid var(--ds-main-border)", borderRadius: "var(--ds-corners)", padding: ".8rem" }}>
                <b className="small">Review Sites</b>
                <div style={{ display: "grid", gap: ".4rem", marginTop: ".5rem" }}>
                  <div className="row row--between small">
                    <span>Google</span>
                    <span className="badge badge--green">Active</span>
                  </div>
                  <div className="row row--between small">
                    <span>Yelp</span>
                    <span className="badge">Not connected</span>
                  </div>
                  <div className="row row--between small">
                    <span>Trustpilot</span>
                    <span className="badge">Coming soon</span>
                  </div>
                </div>
              </div>

              {/* Social */}
              <div style={{ border: "1px solid var(--ds-main-border)", borderRadius: "var(--ds-corners)", padding: ".8rem" }}>
                <b className="small">Social Media</b>
                <div style={{ display: "grid", gap: ".4rem", marginTop: ".5rem" }}>
                  <div className="row row--between small">
                    <span>Facebook</span>
                    <span className="badge">Not connected</span>
                  </div>
                  <div className="row row--between small">
                    <span>Instagram</span>
                    <span className="badge">Not connected</span>
                  </div>
                  <div className="row row--between small">
                    <span>TikTok</span>
                    <span className="badge">Not connected</span>
                  </div>
                </div>
              </div>

              {/* Channels */}
              <div style={{ border: "1px solid var(--ds-main-border)", borderRadius: "var(--ds-corners)", padding: ".8rem" }}>
                <b className="small">Channels</b>
                <div style={{ display: "grid", gap: ".4rem", marginTop: ".5rem" }}>
                  <div className="row row--between small">
                    <span title="The 1-way SMS channel sends messages through a shared number pool that isn’t associated with your business.">1-way SMS</span>
                    <span className="badge badge--green">Active</span>
                  </div>
                  <Toggle
                    label="2-way SMS"
                    description={
                      extra?.twoWayNumber
                        ? `Dedicated number ${extra.twoWayNumber}`
                        : "The 2-way SMS channel uses a dedicated phone number linked to your business location, ensuring maximum message deliverability."
                    }
                    checked={Boolean(extra?.twoWaySms)}
                    onChange={(v) =>
                      updateEx.mutate({
                        name: current,
                        patch: {
                          twoWaySms: v,
                          ...(v && !extra?.twoWayNumber ? { twoWayNumber: "+1 718-555-0100" } : {}),
                        },
                      })
                    }
                  />
                  <div className="row row--between small">
                    <span>WhatsApp</span>
                    <span className="badge">Not connected</span>
                  </div>
                </div>
              </div>
            </div>

            <p className="small muted" style={{ marginTop: ".9rem" }}>
              Location ID: <code>{extra?.id ?? locationIdFor(current)}</code> — use it when calling the API or
              opening automations for this location.
            </p>
          </div>
        ) : (
          <div className="card">
            <p className="muted small">No locations found</p>
          </div>
        )}
      </div>

      {/* Add location dialog */}
      {addOpen && (
        <Overlay onClose={() => setAddOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>New Location</h2>
          <p className="small muted">Give your new location a name — you can connect its channels afterwards.</p>
          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>Name</label>
            <input
              className="input"
              placeholder="Enter a name..."
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && tryAdd()}
              autoFocus
            />
          </div>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setAddOpen(false)}>Cancel</button>
            <button className="btn btn--brand" disabled={addLocation.isPending} onClick={tryAdd}>
              {addLocation.isPending ? "Adding…" : "Add location"}
            </button>
          </div>
        </Overlay>
      )}

      {/* Max locations dialog */}
      {maxDialog && (
        <Overlay onClose={() => setMaxDialog(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Maximum locations reached</h2>
          <p className="small muted">
            You’ve reached the maximum number of locations allowed by your subscription plan. To add a new
            location, open your billing portal and increase the quantity of locations in your subscription. Once
            updated, you’ll be able to add more locations.
          </p>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--brand" onClick={() => setMaxDialog(false)}>Go to Billing</button>
          </div>
        </Overlay>
      )}

      {/* Edit name dialog */}
      {editName && (
        <Overlay onClose={() => setEditName(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Edit Location</h2>
          <p className="small muted">Edit the name of your location.</p>
          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>Name</label>
            <input
              className="input"
              placeholder="Enter a name..."
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const value = editValue.trim();
                  if (value.length >= 2 && value !== editName) saveName.mutate({ from: editName, to: value });
                }
              }}
            />
          </div>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditName(null)}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={saveName.isPending || editValue.trim().length < 2 || editValue.trim() === editName}
              onClick={() => saveName.mutate({ from: editName, to: editValue.trim() })}
            >
              {saveName.isPending ? "Saving…" : "Save"}
            </button>
          </div>
        </Overlay>
      )}

      {/* Delete location dialog */}
      {deleteTarget && (
        <Overlay onClose={() => setDeleteTarget(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Delete location</h2>
          <p className="small muted">
            By proceeding with this action, you will delete the location <strong>{deleteTarget}</strong>,
            permanently removing all associated data, including channel connections and integrations. Confirm to
            proceed with the deletion.
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={deleteChecked}
              onChange={(e) => setDeleteChecked(e.target.checked)}
            />
            I confirm that I want to delete this location.
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setDeleteTarget(null)}>Cancel</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!deleteChecked || removeLocation.isPending}
              onClick={() => removeLocation.mutate(deleteTarget)}
            >
              {removeLocation.isPending ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
