import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiDownloadBackup, apiRestoreBackup } from "../../lib/settingsApi";
import { useToast } from "../../components/ui";
import { PageHead } from "./common";

/**
 * Settings → Backup: download a full-store .json backup, restore one from a
 * file (destructive — replaces everything, with a confirm step), plus a note
 * about the automatic hourly backups written next to store.json.
 * Strings live in locales/{en,es}/backup.json.
 */

export default function BackupPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [busy, setBusy] = useState<"download" | "restore" | null>(null);

  function download() {
    setBusy("download");
    apiDownloadBackup()
      .then(() => toast(t("backup.downloadedToast")))
      .catch((e: Error) => toast(e.message))
      .finally(() => setBusy(null));
  }

  function restoreFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      let snapshot: unknown;
      try {
        snapshot = JSON.parse(String(reader.result ?? ""));
      } catch {
        toast(t("backup.invalidFile"));
        return;
      }
      if (!window.confirm(t("backup.restoreConfirm"))) return;
      setBusy("restore");
      apiRestoreBackup(snapshot)
        .then((res) => {
          toast(t("backup.restoredToast", { users: res.users, businesses: res.businesses }));
          // Full page reload: every query cache, store slice and route state
          // must re-read the restored store.
          window.setTimeout(() => window.location.reload(), 900);
        })
        .catch((e: Error) => toast(e.message))
        .finally(() => setBusy(null));
    };
    reader.readAsText(file);
  }

  return (
    <div>
      <PageHead title={t("backup.title")} description={t("backup.desc")} />

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))" }}>
        <div className="card">
          <div className="card__title">{t("backup.downloadTitle")}</div>
          <p className="small muted" style={{ marginBottom: ".9rem" }}>{t("backup.downloadDesc")}</p>
          <button className="btn btn--brand" disabled={busy !== null} onClick={download}>
            {busy === "download" ? t("backup.preparing") : t("backup.downloadBtn")}
          </button>
        </div>

        <div className="card">
          <div className="card__title">{t("backup.restoreTitle")}</div>
          <p className="small muted" style={{ marginBottom: ".9rem" }}>{t("backup.restoreDesc")}</p>
          <label className="btn btn--soft" style={{ cursor: "pointer" }}>
            {busy === "restore" ? t("backup.restoring") : t("backup.restoreBtn")}
            <input
              type="file"
              accept=".json,application/json"
              hidden
              disabled={busy !== null}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) restoreFile(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        <div className="card">
          <div className="card__title">{t("backup.autoTitle")}</div>
          <p className="small muted" style={{ marginBottom: ".5rem" }}>{t("backup.autoDesc")}</p>
          <p className="small muted" style={{ wordBreak: "break-all" }}>
            <b>{t("backup.autoPath")}</b> server/data/backups/
          </p>
          <p className="small muted">{t("backup.autoEnv")}</p>
        </div>
      </div>
    </div>
  );
}
