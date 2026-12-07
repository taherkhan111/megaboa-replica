import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  apiDeleteTeamMember,
  apiGetTeam,
  apiSaveTeamMember,
} from "../../lib/settingsApi";
import type { TeamMember } from "../../types";
import { useActiveBusiness } from "../../store/auth";
import { Overlay } from "../ContactsPage";
import { Spinner, useToast } from "../../components/ui";
import { PageHead, Toggle } from "./common";

/**
 * Settings → Team: owner + staff table, add/edit sheet with the real
 * form copy, and the checkbox-confirmed delete dialog.
 */

const EMPTY_MEMBER: TeamMember = {
  id: "",
  fullName: "",
  email: "",
  role: "Staff",
  language: "English",
  locations: [],
  welcomeEmail: true,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function TeamPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const business = useActiveBusiness();

  const { data, isLoading } = useQuery({ queryKey: ["settings", "team"], queryFn: apiGetTeam });

  const [editor, setEditor] = useState<{ mode: "add" | "edit"; member: TeamMember } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<TeamMember | null>(null);
  const [deleteChecked, setDeleteChecked] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (editor) setFormError("");
  }, [editor]);

  const save = useMutation({
    mutationFn: apiSaveTeamMember,
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "team"], next);
      setEditor(null);
      toast(editor?.mode === "add" ? t("setTeam.memberAdded") : t("setTeam.memberUpdated"));
    },
  });

  const remove = useMutation({
    mutationFn: apiDeleteTeamMember,
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "team"], next);
      setConfirmDelete(null);
      setDeleteChecked(false);
      toast(t("setTeam.memberDeleted"));
    },
  });

  if (isLoading || !data) return <Spinner label={t("setTeam.loading")} />;

  function submitEditor() {
    if (!editor) return;
    const m = editor.member;
    if (m.fullName.trim().length < 2) return setFormError(t("setTeam.errFullName"));
    if (!EMAIL_RE.test(m.email)) return setFormError(t("setTeam.errEmail"));
    if (m.role === "Staff" && m.locations.length === 0) {
      return setFormError(t("setTeam.errStaffLocation"));
    }
    const existing = data!.find((t) => t.email.toLowerCase() === m.email.toLowerCase() && t.id !== m.id);
    if (editor.mode === "add" && existing) return setFormError(t("setTeam.errEmailTaken"));
    save.mutate({ ...m, id: m.id || `tm_${Date.now()}` });
  }

  function toggleLocation(member: TeamMember, location: string): TeamMember {
    const locations = member.locations.includes(location)
      ? member.locations.filter((l) => l !== location)
      : [...member.locations, location];
    return { ...member, locations };
  }

  return (
    <div>
      <PageHead
        title={t("setTeam.title")}
        description={t("setTeam.desc")}
        actions={
          <button className="btn btn--brand" onClick={() => setEditor({ mode: "add", member: EMPTY_MEMBER })}>
            {t("setTeam.addMember")}
          </button>
        }
      />

      <div className="card" style={{ padding: 0 }}>
        <div style={{ overflowX: "auto" }}>
          <table className="ct__table">
            <thead>
              <tr>
                <th>{t("setTeam.fullName")}</th>
                <th>{t("common.email")}</th>
                <th>{t("setTeam.role")}</th>
                <th>{t("setTeam.language")}</th>
                <th>{t("setTeam.locations")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.map((member) => (
                <tr key={member.id}>
                  <td>
                    <b>{member.fullName || t("setTeam.noName")}</b>
                    {member.isYou && (
                      <span className="badge badge--brand" style={{ marginLeft: 6 }}>{t("setTeam.you")}</span>
                    )}
                  </td>
                  <td className="small">{member.email}</td>
                  <td>
                    <span className={`badge ${member.role === "Owner" ? "badge--green" : ""}`}>
                      {member.role === "Owner" ? t("setTeam.roleOwner") : t("setTeam.roleStaff")}
                    </span>
                  </td>
                  <td className="small">{member.language}</td>
                  <td className="small muted">
                    {member.role === "Owner"
                      ? t("setTeam.allLocations")
                      : member.locations.length > 0
                        ? member.locations.join(", ")
                        : "—"}
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    {!member.isYou && (
                      <>
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() => setEditor({ mode: "edit", member: { ...member } })}
                        >
                          {t("common.edit")}
                        </button>{" "}
                        <button
                          className="btn btn--ghost btn--sm"
                          style={{ color: "var(--ds-danger)" }}
                          onClick={() => {
                            setConfirmDelete(member);
                            setDeleteChecked(false);
                          }}
                        >
                          {t("common.delete")}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / edit sheet */}
      {editor && (
        <Overlay onClose={() => setEditor(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>
            {editor.mode === "add" ? t("setTeam.addMember") : t("setTeam.editMember")}
          </h2>
          <p className="small muted">
            {editor.mode === "add"
              ? t("setTeam.addDesc")
              : t("setTeam.editDesc")}
          </p>

          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>{t("setTeam.fullName")}</label>
            <input
              className="input"
              placeholder={t("setTeam.fullNamePlaceholder")}
              value={editor.member.fullName}
              onChange={(e) => setEditor({ ...editor, member: { ...editor.member, fullName: e.target.value } })}
            />
          </div>

          <div className="field">
            <label>{t("common.email")}</label>
            <input
              className="input"
              placeholder={t("setTeam.emailPlaceholder")}
              value={editor.member.email}
              disabled={editor.mode === "edit"}
              onChange={(e) => setEditor({ ...editor, member: { ...editor.member, email: e.target.value } })}
            />
            {editor.mode === "edit" && <span className="small muted">{t("setTeam.emailFixed")}</span>}
          </div>

          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="field">
              <label>{t("setTeam.role")}</label>
              <select
                className="select"
                value={editor.member.role}
                onChange={(e) =>
                  setEditor({
                    ...editor,
                    member: { ...editor.member, role: e.target.value as TeamMember["role"] },
                  })
                }
              >
                <option value="Staff">{t("setTeam.roleStaff")}</option>
                <option value="Owner">{t("setTeam.roleOwner")}</option>
              </select>
              <span
                className="small muted"
                dangerouslySetInnerHTML={{
                  __html:
                    `${t("setTeam.roleHintOwner")}<br>${t("setTeam.roleHintStaff")}`,
                }}
              />
            </div>

            <div className="field">
              <label>{t("setTeam.language")}</label>
              <select
                className="select"
                value={editor.member.language}
                onChange={(e) => setEditor({ ...editor, member: { ...editor.member, language: e.target.value } })}
              >
                <option>English</option>
                <option>Spanish</option>
                <option>French</option>
                <option>German</option>
                <option>Italian</option>
              </select>
              <span className="small muted">
                {t("setTeam.languageHint")}
              </span>
            </div>
          </div>

          {editor.member.role === "Staff" && (
            <div className="field">
              <label>{t("setTeam.selectLocations")}</label>
              <div style={{ display: "grid", gap: ".35rem" }}>
                {(business?.locations ?? []).length === 0 && (
                  <span className="small muted">{t("setTeam.noLocations")}</span>
                )}
                {(business?.locations ?? []).map((loc) => (
                  <label key={loc} className="row small" style={{ gap: ".5rem", alignItems: "center" }}>
                    <input
                      type="checkbox"
                      checked={editor.member.locations.includes(loc)}
                      onChange={() =>
                        setEditor({ ...editor, member: toggleLocation(editor.member, loc) })
                      }
                    />
                    {loc}
                  </label>
                ))}
              </div>
            </div>
          )}

          <Toggle
            label={t("setTeam.welcomeEmail")}
            description={t("setTeam.welcomeEmailDesc")}
            checked={editor.member.welcomeEmail}
            onChange={(v) => setEditor({ ...editor, member: { ...editor.member, welcomeEmail: v } })}
          />

          {formError && (
            <p className="small" style={{ color: "var(--ds-danger)", marginTop: ".6rem" }}>{formError}</p>
          )}

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditor(null)}>{t("common.cancel")}</button>
            <button
              className="btn btn--brand"
              disabled={save.isPending}
              onClick={submitEditor}
            >
              {save.isPending ? t("common.saving") : editor.mode === "add" ? t("setTeam.addMember") : t("setTeam.saveChanges")}
            </button>
          </div>
        </Overlay>
      )}

      {/* Delete confirm */}
      {confirmDelete && (
        <Overlay onClose={() => setConfirmDelete(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>{t("setTeam.deleteTitle")}</h2>
          <p className="small muted">
            {t("setTeam.deleteMsgPre")} <strong>{confirmDelete.fullName}</strong>{t("setTeam.deleteMsgPost")}
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={deleteChecked}
              onChange={(e) => setDeleteChecked(e.target.checked)}
            />
            {t("setTeam.confirmDelete")}
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>{t("common.cancel")}</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!deleteChecked || remove.isPending}
              onClick={() => remove.mutate(confirmDelete.id)}
            >
              {remove.isPending ? t("setTeam.deleting") : t("common.delete")}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
