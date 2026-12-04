import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
      toast(editor?.mode === "add" ? "Team member added successfully" : "Team member updated successfully");
    },
  });

  const remove = useMutation({
    mutationFn: apiDeleteTeamMember,
    onSuccess: (next) => {
      queryClient.setQueryData(["settings", "team"], next);
      setConfirmDelete(null);
      setDeleteChecked(false);
      toast("Team member deleted successfully");
    },
  });

  if (isLoading || !data) return <Spinner label="Loading team…" />;

  function submitEditor() {
    if (!editor) return;
    const m = editor.member;
    if (m.fullName.trim().length < 2) return setFormError("Enter the team member's full name.");
    if (!EMAIL_RE.test(m.email)) return setFormError("Enter a valid email address.");
    if (m.role === "Staff" && m.locations.length === 0) {
      return setFormError("At least one location must be selected for Staff role");
    }
    const existing = data!.find((t) => t.email.toLowerCase() === m.email.toLowerCase() && t.id !== m.id);
    if (editor.mode === "add" && existing) return setFormError("This email address is already on your team.");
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
        title="Team"
        description="Invite teammates and control which locations they can manage."
        actions={
          <button className="btn btn--brand" onClick={() => setEditor({ mode: "add", member: EMPTY_MEMBER })}>
            Add team member
          </button>
        }
      />

      <div className="card" style={{ padding: 0 }}>
        <div style={{ overflowX: "auto" }}>
          <table className="ct__table">
            <thead>
              <tr>
                <th>Full Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Language</th>
                <th>Locations</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.map((member) => (
                <tr key={member.id}>
                  <td>
                    <b>{member.fullName || "No name"}</b>
                    {member.isYou && (
                      <span className="badge badge--brand" style={{ marginLeft: 6 }}>You</span>
                    )}
                  </td>
                  <td className="small">{member.email}</td>
                  <td>
                    <span className={`badge ${member.role === "Owner" ? "badge--green" : ""}`}>{member.role}</span>
                  </td>
                  <td className="small">{member.language}</td>
                  <td className="small muted">
                    {member.role === "Owner"
                      ? "All locations"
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
                          Edit
                        </button>{" "}
                        <button
                          className="btn btn--ghost btn--sm"
                          style={{ color: "var(--ds-danger)" }}
                          onClick={() => {
                            setConfirmDelete(member);
                            setDeleteChecked(false);
                          }}
                        >
                          Delete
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
            {editor.mode === "add" ? "Add team member" : "Edit team member"}
          </h2>
          <p className="small muted">
            {editor.mode === "add"
              ? "Invite a new team member to collaborate on managing your business account."
              : "Update the details and permissions of your team member."}
          </p>

          <div className="field" style={{ marginTop: ".8rem" }}>
            <label>Full Name</label>
            <input
              className="input"
              placeholder="Enter user's full name"
              value={editor.member.fullName}
              onChange={(e) => setEditor({ ...editor, member: { ...editor.member, fullName: e.target.value } })}
            />
          </div>

          <div className="field">
            <label>Email</label>
            <input
              className="input"
              placeholder="Enter user's email"
              value={editor.member.email}
              disabled={editor.mode === "edit"}
              onChange={(e) => setEditor({ ...editor, member: { ...editor.member, email: e.target.value } })}
            />
            {editor.mode === "edit" && <span className="small muted">Email address cannot be modified</span>}
          </div>

          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
            <div className="field">
              <label>Role</label>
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
                <option value="Staff">Staff</option>
                <option value="Owner">Owner</option>
              </select>
              <span
                className="small muted"
                dangerouslySetInnerHTML={{
                  __html:
                    "Owner: Full access to all features, settings, and locations.<br>Staff: Access limited to assigned locations; company settings excluded",
                }}
              />
            </div>

            <div className="field">
              <label>Language</label>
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
                The selected language will be used for notification emails sent to this user and for the
                application interface
              </span>
            </div>
          </div>

          {editor.member.role === "Staff" && (
            <div className="field">
              <label>Select locations</label>
              <div style={{ display: "grid", gap: ".35rem" }}>
                {(business?.locations ?? []).length === 0 && (
                  <span className="small muted">No locations available</span>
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
            label="Send welcome email"
            description="An email will be sent to the new team member with instructions to set up their account"
            checked={editor.member.welcomeEmail}
            onChange={(v) => setEditor({ ...editor, member: { ...editor.member, welcomeEmail: v } })}
          />

          {formError && (
            <p className="small" style={{ color: "var(--ds-danger)", marginTop: ".6rem" }}>{formError}</p>
          )}

          <div className="row" style={{ justifyContent: "flex-end", marginTop: "1rem", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setEditor(null)}>Cancel</button>
            <button
              className="btn btn--brand"
              disabled={save.isPending}
              onClick={submitEditor}
            >
              {save.isPending ? "Saving…" : editor.mode === "add" ? "Add team member" : "Save changes"}
            </button>
          </div>
        </Overlay>
      )}

      {/* Delete confirm */}
      {confirmDelete && (
        <Overlay onClose={() => setConfirmDelete(null)}>
          <h2 style={{ fontSize: 19, marginTop: 0 }}>Delete Team Member</h2>
          <p className="small muted">
            Are you sure you want to delete this team member <strong>{confirmDelete.fullName}</strong>? This
            action cannot be undone.
          </p>
          <label className="row small" style={{ gap: ".5rem", margin: ".9rem 0", alignItems: "center" }}>
            <input
              type="checkbox"
              checked={deleteChecked}
              onChange={(e) => setDeleteChecked(e.target.checked)}
            />
            I confirm that I want to delete this team member.
          </label>
          <div className="row" style={{ justifyContent: "flex-end", gap: ".6rem" }}>
            <button className="btn btn--ghost" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button
              className="btn"
              style={{ background: "var(--ds-danger)", color: "#fff" }}
              disabled={!deleteChecked || remove.isPending}
              onClick={() => remove.mutate(confirmDelete.id)}
            >
              {remove.isPending ? "Deleting…" : "Delete"}
            </button>
          </div>
        </Overlay>
      )}
    </div>
  );
}
