import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGetLimits, apiRemoveLocationEx } from "../../lib/settingsApi";
import { useAuth, useActiveBusiness } from "../../store/auth";
import { Spinner, useToast } from "../../components/ui";
import { PageHead } from "./common";

/**
 * /location-reconciliation: shown after a plan change that leaves the
 * account over its new plan's location limit. Two paths: reduce
 * locations or upgrade the plan again (real reconciliation copy).
 */

export default function LocationReconciliationPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const business = useActiveBusiness();
  const updateBusiness = useAuth((s) => s.updateBusiness);

  const { data, isLoading } = useQuery({ queryKey: ["settings", "limits"], queryFn: apiGetLimits });
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: async (name: string) => {
      if (!business) throw new Error("no business");
      updateBusiness(business.id, { locations: business.locations.filter((l) => l !== name) });
      await apiRemoveLocationEx(name);
    },
    onSuccess: () => {
      setConfirmDelete(null);
      queryClient.invalidateQueries({ queryKey: ["settings", "limits"] });
      toast("Location deleted successfully");
    },
  });

  if (isLoading || !data || !business) return <Spinner label="Checking your plan…" />;

  const plan = data.plan;
  const excess = business.locations.length - plan.locationLimit;

  if (excess <= 0) {
    return (
      <div>
        <PageHead title="Location Limit Reached" description="Everything is back within your plan limit." />
        <div className="card">
          <p className="small muted">
            You now have {business.locations.length} of {plan.locationLimit} allowed locations. All features are
            available without interruption.
          </p>
          <button className="btn btn--brand" style={{ marginTop: ".8rem" }} onClick={() => navigate("/settings/locations")}>
            Go to Locations
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHead
        title="Location Limit Reached"
        description=""
      />
      <p style={{ marginBottom: "1rem" }}>
        Your current plan allows up to <strong>{plan.locationLimit} locations</strong>, but you currently have{" "}
        <strong>{business.locations.length}</strong>. Choose how you'd like to proceed:
      </p>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        <div className="card">
          <div className="card__title" style={{ margin: 0 }}>Reduce Locations</div>
          <p className="small muted" style={{ marginTop: ".4rem" }}>
            Remove some locations to stay within your plan limit and continue using all features without
            interruption.
          </p>
          <p className="small" style={{ marginTop: ".6rem" }}>
            Please remove at least <strong>{excess}</strong> location{excess > 1 ? "s" : ""} to meet your plan
            limit of <strong>{plan.locationLimit}</strong> locations.
          </p>
        </div>

        <div className="card">
          <div className="card__title" style={{ margin: 0 }}>Upgrade Plan</div>
          <p className="small muted" style={{ marginTop: ".4rem" }}>
            Upgrade your plan to increase the number of locations you can manage.
          </p>
          <button
            className="btn btn--brand"
            style={{ marginTop: ".8rem" }}
            onClick={() => navigate("/settings/billing")}
          >
            Upgrade Plan
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: "1rem", padding: 0 }}>
        <div style={{ padding: ".9rem 1rem .4rem" }}>
          <b className="small">Reduce Locations</b>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="ct__table">
            <thead>
              <tr>
                <th>Location</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {business.locations.map((loc) => (
                <tr key={loc}>
                  <td>{loc}</td>
                  <td style={{ textAlign: "right" }}>
                    <button
                      className="btn btn--ghost btn--sm"
                      style={{ color: "var(--ds-danger)" }}
                      onClick={() => setConfirmDelete(loc)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {business.locations.length === 0 && (
                <tr>
                  <td colSpan={2} className="muted small">No locations found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmDelete && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(29,29,31,.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 60,
            padding: "1rem",
          }}
          onClick={() => setConfirmDelete(null)}
        >
          <div
            className="card"
            style={{ maxWidth: 420, width: "100%", background: "#fff" }}
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: 19, marginTop: 0 }}>Delete location</h2>
            <p className="small muted">Are you sure you want to delete this location? This action cannot be undone.</p>
            <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
              <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button
                className="btn"
                style={{ background: "var(--ds-danger)", color: "#fff" }}
                disabled={remove.isPending}
                onClick={() => remove.mutate(confirmDelete)}
              >
                {remove.isPending ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
