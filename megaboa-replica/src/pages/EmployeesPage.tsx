import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
      toast("Employee saved ✓");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: apiDeleteEmployee,
    onSuccess: (list) => {
      setList(list);
      setDeleteId(null);
      toast("Employee deleted");
    },
  });

  const active = employees.filter((e) => e.active).length;

  return (
    <div>
      <div className="row row--between wrap" style={{ marginBottom: "1rem" }}>
        <div>
          <h1 style={{ fontSize: 26 }}>Employees</h1>
          <p className="muted">Personal review links attribute visits and reviews to each team member ({active} active).</p>
        </div>
        <button className="btn btn--brand" onClick={() => { setDraft(emptyEmployee()); setDialogOpen(true); }}>+ Add employee</button>
      </div>

      {isLoading ? (
        <Spinner label="Loading employees…" />
      ) : (
        <div className="card" style={{ padding: 0, overflow: "hidden" }}>
          <table className="ct__table">
            <thead>
              <tr><th>Employee</th><th>Status</th><th>Visits</th><th>Attributed reviews</th><th>Conversion</th><th></th></tr>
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
                          <div className="muted small">{e.role}{e.aliases.length > 0 ? ` · aka ${e.aliases.join(", ")}` : ""}</div>
                          {deleteId === e.id && (
                            <div className="row" style={{ marginTop: ".4rem" }}>
                              <span className="small muted">Delete?</span>
                              <button className="btn btn--danger btn--sm" onClick={() => deleteMutation.mutate(e.id)}>Yes</button>
                              <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(null)}>No</button>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${e.active ? "badge--green" : ""}`}>{e.active ? "Active" : "Inactive"}</span>
                    </td>
                    <td>{e.visits}</td>
                    <td>{e.attributedReviews}</td>
                    <td><b>{conv.toFixed(1)}%</b></td>
                    <td>
                      <div className="row" style={{ justifyContent: "flex-end", gap: ".35rem" }}>
                        <button className="btn btn--soft btn--sm" onClick={() => setQrId(qrId === e.id ? null : e.id)}>QR</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => { navigator.clipboard?.writeText(`https://${empLink(e.id)}`); toast("Employee review link copied"); }}>Copy link</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => navigate(`/reputation/employees/${e.id}`)}>View</button>
                        <button className="btn btn--ghost btn--sm" onClick={() => setDeleteId(e.id)}>Delete</button>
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
          <h2 style={{ fontSize: 19 }}>{employees.some((e) => e.id === draft.id) ? "Edit employee" : "Add employee"}</h2>
          <div className="ct__form">
            <div className="field">
              <label>Full name</label>
              <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
            </div>
            <div className="field">
              <label>Role</label>
              <input className="input" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder="e.g. Barista" />
            </div>
            <div className="field">
              <label>Aliases — reviews mentioning these names are attributed automatically</label>
              <input
                className="input"
                value={draft.aliases.join(", ")}
                onChange={(e) => setDraft({ ...draft, aliases: e.target.value.split(",").map((a) => a.trim()).filter(Boolean) })}
                placeholder="Maya, Mae"
              />
            </div>
            <label className="row lk__toggle" style={{ gap: ".6rem" }}>
              <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} />
              <span className="small" style={{ fontWeight: 600 }}>Active (receives requests & attribution)</span>
            </label>
          </div>
          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem" }}>
            <button className="btn btn--ghost" onClick={() => { setDialogOpen(false); setDraft(null); }}>Cancel</button>
            <button className="btn btn--brand" disabled={draft.name.trim().length === 0 || saveMutation.isPending} onClick={() => saveMutation.mutate(draft)}>
              {saveMutation.isPending ? "Saving…" : "Save employee"}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}

function EmployeeQr({ id, name }: { id: string; name: string }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    QRCode.toDataURL(`https://${empLink(id)}`, { width: 220, margin: 1 })
      .then(setQr)
      .catch(() => {});
  }, [id]);
  return (
    <div className="row" style={{ marginTop: ".6rem", justifyContent: "flex-end", alignItems: "flex-start" }}>
      <div className="card" style={{ padding: ".7rem", textAlign: "center", width: 240 }}>
        <div className="small muted" style={{ marginBottom: ".4rem" }}>“Scan to review {name.split(" ")[0]}”</div>
        {qr && <img src={qr} alt={`${name} QR`} style={{ width: 180 }} />}
        <button className="btn btn--ghost btn--sm btn--block" style={{ marginTop: ".5rem" }} onClick={() => {
          const a = document.createElement("a");
          a.href = qr;
          a.download = `${name.split(" ")[0].toLowerCase()}-qr.png`;
          a.click();
        }}>
          Download PNG
        </button>
      </div>
    </div>
  );
}

/* ---------------- detail ---------------- */

function EmployeeDetail({ id }: { id: string }) {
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
        <b>Employee not found</b>
        <div style={{ marginTop: "0.8rem" }}>
          <button className="btn btn--ghost" onClick={() => navigate("/reputation/employees")}>← Back to employees</button>
        </div>
      </div>
    );
  }

  const visits = Math.round(employee.visits * factor);
  const attributedCount = Math.round(employee.attributedReviews * factor);
  const conv = visits === 0 ? 0 : (attributedCount / visits) * 100;

  return (
    <div>
      <button className="btn btn--ghost btn--sm" onClick={() => navigate("/reputation/employees")}>← All employees</button>

      <div className="row row--between wrap" style={{ margin: "1rem 0" }}>
        <div className="row">
          <Avatar name={employee.name} />
          <div>
            <h1 style={{ fontSize: 24 }}>{employee.name}</h1>
            <p className="muted small">{employee.role} · joined {employee.joinedAt} · {employee.active ? "Active" : "Inactive"}</p>
          </div>
        </div>
        <div className="row">
          <button className="btn btn--ghost" onClick={() => { navigator.clipboard?.writeText(`https://${empLink(employee.id)}`); toast("Employee review link copied"); }}>
            Copy review link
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
          <div className="card__title">Unique visits</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}>{visits}</div>
        </div>
        <div className="card">
          <div className="card__title">Attributed reviews</div>
          <div style={{ fontSize: 30, fontWeight: 800 }}>{attributedCount}</div>
        </div>
        <div className="card">
          <div className="card__title">Conversion rate</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "var(--ds-main-green-dark)" }}>{conv.toFixed(1)}%</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: "1rem" }}>
        <div className="card__title">Attributed reviews</div>
        {attributed.length === 0 ? (
          <p className="muted small">No reviews mention {employee.name.split(" ")[0]} yet — reviews are attributed via the employee's personal link or aliases.</p>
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
