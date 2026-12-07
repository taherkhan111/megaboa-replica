import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGetLimits, apiRemoveLocationEx } from "../../lib/settingsApi";
import { useAuth, useActiveBusiness } from "../../store/auth";
import { Spinner, useToast } from "../../components/ui";
import { PageHead } from "./common";

/**
 * /location-reconciliation: shown after a plan change that leaves the
 * account over its new plan's location limit. Two paths: reduce
 * locations or upgrade the plan again (real reconciliation copy).
 * Strings live in locales/{en,es}/setReconcile.json.
 */

export default function LocationReconciliationPage() {
  const { t } = useTranslation();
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
      toast(t("setReconcile.deletedToast"));
    },
  });

  if (isLoading || !data || !business) return <Spinner label={t("setReconcile.checking")} />;

  const plan = data.plan;
  const excess = business.locations.length - plan.locationLimit;

  if (excess <= 0) {
    return (
      <div>
        <PageHead title={t("setReconcile.title")} description={t("setReconcile.descOk")} />
        <div className="card">
          <p className="small muted">
            {t("setReconcile.withinOk", {
              used: business.locations.length,
              limit: plan.locationLimit,
            })}
          </p>
          <button className="btn btn--brand" style={{ marginTop: ".8rem" }} onClick={() => navigate("/settings/locations")}>
            {t("setReconcile.goToLocations")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHead
        title={t("setReconcile.title")}
        description=""
      />
      <p style={{ marginBottom: "1rem" }}>
        {t("setReconcile.introBefore")}{" "}
        <strong>{t("setReconcile.introLimit", { count: plan.locationLimit })}</strong>
        {t("setReconcile.introMiddle")}{" "}
        <strong>{business.locations.length}</strong>
        {t("setReconcile.introAfter")}
      </p>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        <div className="card">
          <div className="card__title" style={{ margin: 0 }}>{t("setReconcile.reduceLocations")}</div>
          <p className="small muted" style={{ marginTop: ".4rem" }}>
            {t("setReconcile.reduceDesc")}
          </p>
          <p className="small" style={{ marginTop: ".6rem" }}>
            {t("setReconcile.removeAtLeastBefore")}{" "}
            <strong>{excess}</strong>{" "}
            {t("setReconcile.removeLocations", { count: excess })}{" "}
            <strong>{plan.locationLimit}</strong>{" "}
            {t("setReconcile.locationsWord")}
          </p>
        </div>

        <div className="card">
          <div className="card__title" style={{ margin: 0 }}>{t("setReconcile.upgradePlan")}</div>
          <p className="small muted" style={{ marginTop: ".4rem" }}>
            {t("setReconcile.upgradeDesc")}
          </p>
          <button
            className="btn btn--brand"
            style={{ marginTop: ".8rem" }}
            onClick={() => navigate("/settings/billing")}
          >
            {t("setReconcile.upgradePlan")}
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: "1rem", padding: 0 }}>
        <div style={{ padding: ".9rem 1rem .4rem" }}>
          <b className="small">{t("setReconcile.reduceLocations")}</b>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table className="ct__table">
            <thead>
              <tr>
                <th>{t("setReconcile.locationHeader")}</th>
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
                      {t("common.delete")}
                    </button>
                  </td>
                </tr>
              ))}
              {business.locations.length === 0 && (
                <tr>
                  <td colSpan={2} className="muted small">{t("setReconcile.emptyState")}</td>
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
            <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setReconcile.deleteTitle")}</h2>
            <p className="small muted">{t("setReconcile.deleteDesc")}</p>
            <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem", marginTop: "1rem" }}>
              <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>{t("common.cancel")}</button>
              <button
                className="btn"
                style={{ background: "var(--ds-danger)", color: "#fff" }}
                disabled={remove.isPending}
                onClick={() => remove.mutate(confirmDelete)}
              >
                {remove.isPending ? t("setReconcile.deleting") : t("common.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
