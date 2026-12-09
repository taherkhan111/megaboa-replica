import { mkdirSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { createConnection } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Playwright web server — refuses to start when 5173/5174 are already
 * occupied (a stale dev server answering /api with a different store is
 * how the suite once crashed on `businesses.length` of null), wipes the
 * e2e store (deterministic state every run, never touches the canonical
 * server/data/store.json), then starts the normal dev pair with
 * SEED_DEMO=1 so the demo account is available alongside fresh-signup flows.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const store = join(HERE, "store.json");

function portFree(port) {
  return new Promise((resolve) => {
    const sock = createConnection({ port, host: "127.0.0.1" });
    sock.once("connect", () => {
      sock.destroy();
      resolve(false);
    });
    sock.once("error", () => resolve(true));
  });
}

for (const port of [5173, 5174]) {
  if (!(await portFree(port))) {
    console.error(`[e2e] port ${port} is already in use — stop other dev servers (npm run dev) before npm run test:e2e.`);
    process.exit(1);
  }
}

mkdirSync(HERE, { recursive: true });
rmSync(store, { force: true });
rmSync(`${store}.tmp`, { force: true });

const child = spawn("npm", ["run", "dev"], {
  cwd: join(HERE, ".."),
  env: { ...process.env, STORE_PATH: store, SEED_DEMO: "1" },
  stdio: "inherit",
  shell: true,
});

child.on("exit", (code) => process.exit(code ?? 0));
