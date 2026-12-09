import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { storeFile } from "./store";

/**
 * Automatic store backups — a timestamped copy of store.json is written on
 * boot (skipped when one newer than the interval already exists, so dev
 * restarts don't spam the folder) and then every BACKUP_INTERVAL_MS
 * (default 1 h; 0 disables), keeping the newest BACKUP_KEEP (default 48)
 * files in `<store dir>/backups/`. The test suite (NODE_ENV=test) skips
 * scheduling so runs stay side-effect free; export/restore endpoints
 * live in routes/backup.ts.
 */

const INTERVAL_MS = 60 * 60 * 1000; // 1 hour
const KEEP = 48;

export function backupDir(): string {
  return join(dirname(storeFile()), "backups");
}

/** Copy the store file to the backup dir; returns the written path (null if no store yet). */
export function writeBackup(): string | null {
  const src = storeFile();
  if (!existsSync(src)) return null;
  const dir = backupDir();
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dest = join(dir, `store-${stamp}.json`);
  copyFileSync(src, dest);

  const keep = Number(process.env.BACKUP_KEEP ?? KEEP);
  const files = readdirSync(dir)
    .filter((f) => f.startsWith("store-") && f.endsWith(".json"))
    .sort(); // ISO stamps sort chronologically
  for (const f of files.slice(0, Math.max(0, files.length - keep))) {
    rmSync(join(dir, f), { force: true });
  }
  return dest;
}

/** Age in ms of the newest existing backup (null when none / unreadable). */
function newestBackupAge(): number | null {
  try {
    const files = readdirSync(backupDir()).filter((f) => f.startsWith("store-"));
    if (files.length === 0) return null;
    const newest = Math.max(...files.map((f) => statSync(join(backupDir(), f)).mtimeMs));
    return Date.now() - newest;
  } catch {
    return null;
  }
}

/** Boot-time + interval backups (no-op under NODE_ENV=test). */
export function startBackups(): void {
  if (process.env.NODE_ENV === "test") return;
  const interval = Number(process.env.BACKUP_INTERVAL_MS ?? INTERVAL_MS);
  const run = () => {
    try {
      const file = writeBackup();
      if (file) console.log(`[backup] ${file}`);
    } catch (err) {
      console.error("[backup] failed:", err);
    }
  };
  const age = newestBackupAge();
  if (age === null || age > interval) run();
  if (interval > 0) setInterval(run, interval).unref();
}
