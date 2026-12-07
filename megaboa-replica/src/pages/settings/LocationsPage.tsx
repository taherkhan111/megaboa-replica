import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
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
 * Strings live in locales/{en,es}/setLocations.json.
 */

export default function LocationsPage() {
  const { t } = useTranslation();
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
      toast(t("setLocations.addedToast", { name }));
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
      toast(t("setLocations.deletedToast"));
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
      toast(t("setLocations.updatedToast"));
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
    return <Spinner label={t("setLocations.loading")} />;
  }

  function tryAdd() {
    const name = newName.trim();
    if (name.length < 2) return toast(t("setLocations.errName"));
    if (locations.includes(name)) return toast(t("setLocations.errExists"));
    addLocation.mutate(name);
  }

  const extra = current ? ex[current] : undefined;

  return (
    <div>
      <PageHead
        title={t("setLocations.title")}
        description={t("setLocations.planDesc", { count: plan.locationLimit })}
      />

      <div className="loc" style={{ display: "grid", gridTemplateColumns: "240px minmax(0, 1fr)", gap: "1.2rem", alignItems: "start" }}>
        {/* sidebar */}
        <aside className="card" style={{ padding: ".8rem" }}>
          <div className="row row--between" style={{ marginBottom: ".5rem" }}>
            <b className="small">{t("setLocations.yourLocations")}</b>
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
            {locations.length === 0 && <span className="small muted" style={{ padding: ".4rem" }}>{t("setLocations.emptyState")}</span>}
          </div>

          <button
            className="btn btn--ghost btn--sm"
            style={{ width: "100%", marginTop: ".7rem", opacity: atLimit ? 0.6 : 1 }}
            title={
              atLimit
                ? t("setLocations.maxDesc")
                : t("setLocations.addTitle")
            }
            onClick={() => (atLimit ? setMaxDialog(true) : setAddOpen(true))}
          >
            {atLimit ? t("setLocations.atLimitLabel") : t("setLocations.addLabel")}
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
                  label={t("setLocations.copyIdLabel")}
                  toastLabel={t("setLocations.copyIdToast", { name: current })}
                />
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setEditName(current);
                    setEditValue(current);
                  }}
                >
                  {t("common.edit")}
                </button>
                <button
                  className="btn btn--ghost btn--sm"
                  style={{ color: "var(--ds-danger)" }}
                  onClick={() => {
                    setDeleteTarget(current);
                    setDeleteChecked(false);
                  }}
                >
                  {t("common.delete")}
                </button>
              </div>
            </div>

            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", marginTop: "1rem" }}>
              {/* Review sites */}
              <div style={{ border: "1px solid var(--ds-main-border)", borderRadius: "var(--ds-corners)", padding: ".8rem" }}>
                <b className="small">{t("setLocations.reviewSites")}</b>
                <div style={{ display: "grid", gap: ".4rem", marginTop: ".5rem" }}>
                  <div className="row row--between small">
                    <span>Google</span>
                    <span className="badge badge--green">{t("setLocations.active")}</span>
                  </div>
                  <div className="row row--between small">
                    <span>Yelp</span>
                    <span className="badge">{t("setLocations.notConnected")}</span>
                  </div>
                  <div className="row row--between small">
                    <span>Trustpilot</span>
                    <span className="badge">{t("common.comingSoon")}</span>
                  </div>
                </div>
              </div>

              {/* Social */}
              <div style={{ border: "1px solid var(--ds-main-border)", borderRadius: "var(--ds-corners)", padding: ".8rem" }}>
                <b className="small">{t("setLocations.socialMedia")}</b>
                <div style={{ display: "grid", gap: ".4rem", marginTop: ".5rem" }}>
                  <div className="row row--between small">
                    <span>Facebook</span>
                    <span className="badge">{t("setLocations.notConnected")}</span>
                  </div>
                  <div className="row row--between small">
                    <span>Instagram</span>
                    <span className="badge">{t("setLocations.notConnected")}</span>
                  </div>
                  <div className="row row--between small">
                    <span>TikTok</span>
                    <span className="badge">{t("setLocations.notConnected")}</span>
                  </div>
                </div>
              </div>

              {/* Channels */}
              <div style={{ border: "1px solid var(--ds-main-border)", borderRadius: "var(--ds-corners)", padding: ".8rem" }}>
                <b className="small">{t("setLocations.channels")}</b>
                <div style={{ display: "grid", gap: ".4rem", marginTop: ".5rem" }}>
                  <div className="row row--between small">
                    <span title={t("setLocations.oneWaySmsHint")}>{t("setLocations.oneWaySms")}</span>
                    <span className="badge badge--green">{t("setLocations.active")}</span>
                  </div>
                  <Toggle
                    label={t("setLocations.twoWaySms")}
                    description={
                      extra?.twoWayNumber
                        ? t("setLocations.dedicatedNumber", { number: extra.twoWayNumber })
                        : t("setLocations.twoWayDesc")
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
                    <span className="badge">{t("setLocations.notConnected")}</span>
                  </div>
                </div>
              </div>
            </div>

            <p className="small muted" style={{ marginTop: ".9rem" }}>
              {t("setLocations.locationIdPrefix")}{" "}
              <code>{extra?.id ?? locationIdFor(current)}</code>{" "}
              {t("setLocations.locationIdSuffix")}
            </p>
          </div>
        ) : (
          <div className="card">
            <p className="muted small">{t("setLocations.emptyState")}</p>
          </div>
        )}
      </div>

      {/* Add location dialog */}
      {addOpen && (
        <Overlay onClose={() => setAddOpen(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setLocations.newLocationTitle")}</h2>
          <p className="small muted">{t("setLocations.newLocationDesc")}</p>
          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>{t("common.name")}</label>
            <input
              className="input"
              placeholder={t("setLocations.namePlaceholder")}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && tryAdd()}
              autoFocus
            />
          </div>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => setAddOpen(false)}>{t("common.cancel")}</button>
            <button className="btn btn--brand" disabled={addLocation.isPending} onClick={tryAdd}>
              {addLocation.isPending ? t("setLocations.adding") : t("setLocations.addLocationBtn")}
            </button>
          </div>
        </Overlay>
      )}

      {/* Max locations dialog */}
      {maxDialog && (
        <Overlay onClose={() => setMaxDialog(false)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setLocations.maxTitle")}</h2>
          <p className="small muted">
            {t("setLocations.maxDesc")}
          </p>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--brand" onClick={() => setMaxDialog(false)}>{t("setLocations.goToBilling")}</button>
          </div>
        </Overlay>
      )}

      {/* Edit name dialog */}
      {editName && (
        <Overlay onClose={() => setEditName(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setLocations.editTitle")}</h2>
          <p className="small muted">{t("setLocations.editDesc")}</p>
          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>{t("common.name")}</label>
            <input
              className="input"
              placeholder={t("setLocations.namePlaceholder")}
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
            <button className="btn btn--ghost" onClick={() => setEditName(null)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={saveName.isPending || editValue.trim().length < 2 || editValue.trim() === editName}
              onClick={() => saveName.mutate({ from: editName, to: editValue.trim() })}
            >
              {saveName.isPending ? t("common.saving") : t("common.save")}
            </button>
          </div>
        </Overlay>
      )}

      {/* Delete location dialog */}
      {deleteTarget && (
        <Overlay onClose={() => setDeleteTarget(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setLocations.deleteTitle")}</h2>
          <p className="small muted">
            {t("setLocations.deleteDescBefore")}{" "}
            <strong>{deleteTarget}</strong>
            {t("setLocations.deleteDescAfter")}
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={deleteChecked}
              onChange={(e) => setDeleteChecked(e.target.checked)}
            />
            {t("setLocations.deleteConfirm")}
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setDeleteTarget(null)}>{t("common.cancel")}</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!deleteChecked || removeLocation.isPending}
              onClick={() => removeLocation.mutate(deleteTarget)}
            >
              {removeLocation.isPending ? t("setLocations.deleting") : t("common.delete")}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
