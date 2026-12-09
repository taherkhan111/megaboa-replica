import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Cloudflare Tunnel launcher — builds the SPA if needed, starts the
 * production server (Express serves dist/ + /api on 127.0.0.1:5174) and
 * opens a cloudflared quick tunnel to it, printing the public
 * https://<random>.trycloudflare.com URL.
 *
 * Usage:  npm run tunnel          (PORT overrides the local port)
 * Needs:  cloudflared on PATH     (see install hints printed if missing)
 * Stop:   Ctrl+C — both children are torn down together.
 *
 * Hardening for a public URL is env-driven, see README "Hosting":
 *   SIGNUP_ALLOWLIST=a@b.c   who may create an account (else 403)
 *   BACKUP_OWNER=a@b.c       who may export/restore the store
 * The server stays bound to loopback; the tunnel is the only way in.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.PORT ?? "5174";
const localUrl = `http://127.0.0.1:${PORT}`;

function fail(msg) {
  console.error(`[tunnel] ${msg}`);
  process.exit(1);
}

// --- 1. cloudflared must be on PATH -------------------------------------
const probe = spawnSync("cloudflared", ["--version"], { stdio: "ignore" });
if (probe.error || probe.status !== 0) {
  fail(
    [
      "cloudflared was not found on PATH.",
      "  Windows:  winget install --id Cloudflare.cloudflared",
      "  macOS:    brew install cloudflare/cloudflared/cloudflared",
      "  Linux:    https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/",
      "Then re-run: npm run tunnel",
    ].join("\n"),
  );
}

// --- 2. build the SPA if dist/ is missing --------------------------------
if (!existsSync(join(root, "dist", "index.html"))) {
  console.log("[tunnel] no dist/ build found - running `npm run build` first...");
  const build = spawnSync("npm", ["run", "build"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (build.status !== 0) fail("build failed - fix the errors above and retry.");
}

// --- 3. production server (loopback only) --------------------------------
const tsxCli = join(root, "node_modules", "tsx", "dist", "cli.mjs");
if (!existsSync(tsxCli)) fail("missing dependency: node_modules/tsx - run `npm install` first.");

const server = spawn(process.execPath, [tsxCli, "server/index.ts"], {
  cwd: root,
  env: { ...process.env, NODE_ENV: "production", PORT },
  stdio: ["ignore", "inherit", "inherit"],
});

// --- 4. wait for the API to answer before tunneling to it ----------------
async function waitHealthy() {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) fail(`server exited with code ${server.exitCode}`);
    try {
      const r = await fetch(`${localUrl}/api/health`);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  fail(`server did not become healthy on ${localUrl}`);
}

// --- 5. cloudflared quick tunnel -----------------------------------------
const children = [server];
function shutdown(code = 0) {
  for (const c of children) {
    if (c.exitCode === null && !c.killed) c.kill();
  }
  process.exit(code);
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

await waitHealthy();

const cf = spawn("cloudflared", ["tunnel", "--url", localUrl, "--no-autoupdate"], {
  cwd: root,
  stdio: ["ignore", "pipe", "pipe"],
});
children.push(cf);

let announced = false;
const onChunk = (buf) => {
  const text = buf.toString();
  // cloudflared logs connection noise to stderr; keep it but flag the URL.
  process.stdout.write(text.startsWith("[cf]") ? text : `[cf] ${text}`);
  const m = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
  if (m && !announced) {
    announced = true;
    console.log(
      [
        "",
        `[tunnel] local:  ${localUrl}`,
        `[tunnel] public: ${m[0]}`,
        "[tunnel] Ctrl+C to stop both the server and the tunnel.",
        "",
      ].join("\n"),
    );
  }
};
cf.stdout.on("data", onChunk);
cf.stderr.on("data", onChunk);
cf.on("exit", (code) => {
  if (!announced) fail(`cloudflared exited early (code ${code}) before printing a URL.`);
  console.log(`[tunnel] cloudflared exited (code ${code})`);
  shutdown(code ?? 0);
});
server.on("exit", (code) => {
  console.log(`[tunnel] server exited (code ${code})`);
  shutdown(code ?? 0);
});
