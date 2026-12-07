import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import QRCode from "qrcode";
import { apiGetReviews } from "../lib/coreApi";
import { apiDeleteEmployee, apiGetEmployees, apiSaveEmployee } from "../lib/peopleApi";
import { businessSlug } from "../lib/scope";
import { PERIODS, type PeriodId } from "../data/seedPeople";
import type { Employee } from "../types";
import { Avatar, Spinner, Stars, useToast } from "../components/ui";
import { Overlay } from "./ContactsPage";

const emptyEmployee = (): Employee => ({
  id: `e_${Date.now()}`,
  name: "",
  aliases: [],
  role: "",
  active: true,
  visits: 0,
  attributedReviews: 0,
  joinedAt: new Date().toISOString().slice(0, 10),
});

const empLink = (id: string) => `review.${businessSlug()}.co/r/e/${id}`;

export default function EmployeesPage() {
  const { id } = useParams();
  return id ? <EmployeeDetail id={id} /> : <EmployeeList />;
}

/* ---------------- list ---------------- */

function EmployeeList() {
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: employees = [], isLoading } = useQuery({ queryKey: ["employees"], queryFn: apiGetEmployees });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState<Employee | null>(null);
  const [qrId, setQrId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const setList = (list: Employee[]) => {
    queryClient.cancelQueries({ queryKey: ["employees"] });
    queryClient.setQueryData(["employees"], list);
  };

  const saveMutation = useMutation({
    mutationFn: apiSaveEmployee,
    onSuccess: (list) => {
      setList(list);
      setDialogOpen(false);
      setDraft(null);
      toast(t("employees.savedToast"));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: apiDeleteEmployee,
    onSuccess: (list) => {
      setList(list);
      setDeleteId(null);
      toast(t("employees.deletedToast"));
    },
  });

  const active = employees.filter((e) => e.active).length;

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>{t("employees.title")}</h1>
          <p className="muted">{t("employees.desc", { count: active })}</p>
        </div>
        <button className="btn btn--brand" onClick={() => { setDraft(emptyEmployee()); setDialogOpen(true); }}>{t("employees.addEmployeeBtn")}</button>
      </div>

      {isLoading ? (
        <Spinner label={t("employees.loading")} />
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="ct__table">
            <thead>
              <tr><th>{t("employees.colEmployee")}</th><th>{t("common.status")}</th><th>{t("employees.colVisits")}</th><th>{t("employees.attributedReviews")}</th><th>{t("employees.colConversion")}</th><th></th></tr>
            </thead>
            <tbody>
              {employees.map((e) => {
                const conv = e.visits === 0 ? 0 : (e.attributedReviews / e.visits) * 100;
                return (
                  <tr key={e.id}>
                    <td>
                      <div className="row">
                        <Avatar name={e.name} />
                        <div>
                          <b style={{ cursor: "pointer", color: "var(--brand-dark)" }} onClick={() => navigate(`/reputation/employees/${e.id}`)}>{e.name}</b>
                          <div className="muted small">{e.role}{e.aliases.length > 0 ? t("employees.akaSuffix", { names: e.aliases.join(", ") }) : ""}</div>
                          {deleteId === e.id && (
                            <div className="row" style={{ marginTop: ".4rem" }}>
                              <span className="small muted">{t("employees.deleteConfirm")}</span>
                              <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(e.id)}>{t("common.yes")}</button>
                              <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>{t("common.no")}</button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${e.active ? "badge--green" : ""}`}>{e.active ? t("employees.statusActive") : t("employees.statusInactive")}</span>
                    </td>
                    <td>{e.visits}</td>
                    <td>{e.attributedReviews}</td>
                    <td><b>{conv.toFixed(1)}%</b></td>
                    <td>
                      <div className="row" style={{ justifyContent: "flex-end", gap: ".35rem" }}>
                        <button className="btn btn--soft btn--sm" onClick={() => setQrId(qrId === e.id ? null : e.id)}>QR</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => { navigator.clipboard?.writeText(`https://${empLink(e.id)}`); toast(t("employees.linkCopied")); }}>{t("employees.copyLink")}</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => navigate(`/reputation/employees/${e.id}`)}>{t("common.view")}</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(e.id)}>{t("common.delete")}</button>
                      </div>
                      {qrId === e.id && <EmployeeQr id={e.id} name={e.name} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {dialogOpen && draft && (
        <Overlay onClose={() => { setDialogOpen(false); setDraft(null); }}>
          <h2 style={{ fontSize: 19 }}>{employees.some((e) => e.id === draft.id) ? t("employees.editEmployee") : t("employees.addEmployee")}</h2>
          <div className="ct__form">
            <div className="field">
              <label>{t("employees.fullName")}</label>
              <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
            </div>
            <div className="field">
              <label>{t("employees.roleLabel")}</label>
              <input className="input" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder={t("employees.rolePlaceholder")} />
            </div>
            <div className="field">
              <label>{t("employees.aliasesLabel")}</label>
              <input
                className="input"
                value={draft.aliases.join(", ")}
                onChange={(e) => setDraft({ ...draft, aliases: e.target.value.split(",").map((a) => a.trim()).filter(Boolean) })}
                placeholder="Maya, Mae"
              />
            </div>
            <label className="row lk__toggle" style={{ gap: ".6rem" }}>
              <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
              <span className="small" style={{ fontWeight: 600 }}>{t("employees.activeToggle")}</span>
            </label>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => { setDialogOpen(false); setDraft(null); }}>{t("common.cancel")}</button>
            <button className="btn btn--brand" disabled={draft.name.trim().length === 0 || saveMutation.isPending} onClick={() => saveMutation.mutate(draft)}>
              {saveMutation.isPending ? t("common.saving") : t("employees.saveEmployee")}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

function EmployeeQr({ id, name }: { id: string; name: string }) {
  const { t } = useTranslation();
  const [qr, setQr] = useState("");
  useEffect(() => {
    QRCode.toDataURL(`https://${empLink(id)}`, { width: 220, margin: 1 })
      .then(setQr)
      .catch(() => {});
  }, [id]);
  return (
    <div className="row" style={{ marginTop: ".6rem", justifyContent: "flex-end", alignItems: "flex-start" }}>
      <div className="card" style={{ padding: ".7rem", textAlign: "center", width: 240 }}>
        <div className="small muted" style={{ marginBottom: ".4rem" }}>{t("employees.scanToReview", { name: name.split(" ")[0] })}</div>
        {qr && <img src={qr} alt={`${name} QR`} style={{ width: 180 }} />}
        <button className="btn btn--ghost btn--sm btn--block" style={{ marginTop: ".5rem" }} onClick={() => {
          const a = document.createElement("a");
          a.href = qr;
          a.download = `${name.split(" ")[0].toLowerCase()}-qr.png`;
          a.click();
        }}>
          {t("employees.downloadPng")}
        </button>
      </div>
    </div>
  );
}

/* ---------------- detail ---------------- */

function EmployeeDetail({ id }: { id: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: employees = [], isLoading } = useQuery({ queryKey: ["employees"], queryFn: apiGetEmployees });
  const { data: reviews = [] } = useQuery({ queryKey: ["reviews"], queryFn: apiGetReviews });
  const [period, setPeriod] = useState<PeriodId>("week");

  const employee = employees.find((e) => e.id === id);
  const factor = PERIODS.find((p) => p.id === period)?.factor ?? 1;

  const attributed = useMemo(
    () => reviews.filter((r) => r.employee && employee && r.employee === employee.name.split(" ")[0]),
    [reviews, employee],
  );

  if (isLoading) return <Spinner />;
  if (!employee) {
    return (
      <div className="card" style={{ textAlign: "center", padding: "3rem" }}>
        <b>{t("employees.notFound")}</b>
        <div style={{ marginTop: "0.8rem" }}>
          <button className="btn btn--ghost" onClick={() => navigate("/reputation/employees")}>{t("employees.backToEmployees")}</button>
        </div>
      </div>
    );
  }

  const visits = Math.round(employee.visits * factor);
  const attributedCount = Math.round(employee.attributedReviews * factor);
  const conv = visits === 0 ? 0 : (attributedCount / visits) * 100;

  return (
    <div>
      <button className="btn btn--ghost btn--sm" onClick={() => navigate("/reputation/employees")}>{t("employees.allEmployees")}</button>

      <div className="row row--between wrap" style={{ margin: "1rem 0" }}>
        <div className="row">
          <Avatar name={employee.name} />
          <div>
            <h1 style={{ fontSize: 24 }}>{employee.name}</h1>
            <p className="muted small">{t("employees.metaLine", { role: employee.role, date: employee.joinedAt, status: employee.active ? t("employees.statusActive") : t("employees.statusInactive") })}</p>
          </div>
        </div>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => { navigator.clipboard?.writeText(`https://${empLink(employee.id)}`); toast(t("employees.linkCopied")); }}>
            {t("employees.copyReviewLink")}
          </button>
        </div>
      </div>

      <div className="row wrap" style={{ gap: "0.5rem", marginBottom: "1rem" }}>
        {PERIODS.map((p) => (
          <button key={p.id} className={`ct__tag ${period === p.id ? "is-active" : ""}`} onClick={() => setPeriod(p.id)}>
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid--3">
        <div className="card">
          <div className="card__title">{t("employees.uniqueVisits")}</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}>{visits}</div>
        </div>
        <div className="card">
          <div className="card__title">{t("employees.attributedReviews")}</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}>{attributedCount}</div>
        </div>
        <div className="card">
          <div className="card__title">{t("employees.conversionRate")}</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "var(--ds-main-green-dark)" }}>{conv.toFixed(1)}%</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="card__title">{t("employees.attributedReviews")}</div>
        {attributed.length === 0 ? (
          <p className="muted small">{t("employees.noAttributed", { name: employee.name.split(" ")[0] })}</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem" }}>
            {attributed.map((r) => (
              <div key={r.id} className="row" style={{ alignItems: "flex-start", gap: "0.7rem" }}>
                <Stars rating={r.rating} max={r.maxRating} />
                <div style={{ flex: 1 }}>
                  <b className="small">{r.reviewerName}</b> <span className="badge">{r.source}</span>
                  <p className="small">{r.text}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
