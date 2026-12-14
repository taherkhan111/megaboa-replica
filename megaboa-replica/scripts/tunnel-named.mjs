import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";

/**
 * Cloudflare NAMED tunnel launcher — stable https://<hostname> instead of
 * the random quick-tunnel URL (see tunnel.mjs for that).
 *
 * Usage:
 *   npm run tunnel:named                     # runs an existing tunnel
 *   TUNNEL_HOSTNAME=megaboa.example.com npm run tunnel:named
 *                                            # first run: full auto-setup
 *
 * First run (TUNNEL_HOSTNAME set, no .cloudflared/config.yml yet):
 *   1. verifies the origin cert from `cloudflared tunnel login`
 *   2. `tunnel create` (reuses an existing tunnel of the same name)
 *   3. `tunnel route dns` — CNAME <hostname> -> <tunnel-id>.cfargotunnel.com
 *   4. writes .cloudflared/config.yml (gitignored, project-local)
 * then starts the production server + tunnel like `npm run tunnel`.
 *
 * Env:
 *   TUNNEL_NAME      tunnel name (default megaboa-replica)
 *   TUNNEL_HOSTNAME  public hostname, must be a zone on your Cloudflare
 *                    account (first run only; config wins afterwards)
 *   PORT             local origin port (default 5174)
 *
 * Prereq (once per machine):  cloudflared tunnel login
 * Stop: Ctrl+C — server and tunnel torn down together.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = process.env.PORT ?? "5174";
const localUrl = `http://127.0.0.1:${PORT}`;
const TUNNEL_NAME = process.env.TUNNEL_NAME ?? "megaboa-replica";
const cfDir = join(root, ".cloudflared");
const configPath = join(cfDir, "config.yml");
const tokenPath = join(cfDir, "token");
const certPath = join(homedir(), ".cloudflared", "cert.pem");

/**
 * Two modes:
 *  - TOKEN mode (dashboard-managed tunnel): a token from the One Dash
 *    tunnel page (env TUNNEL_TOKEN or .cloudflared/token) — no origin
 *    cert, no setup; the dashboard owns hostname + DNS.
 *  - CERT mode: origin cert from `cloudflared tunnel login` + local
 *    .cloudflared/config.yml (auto-created on first run, see below).
 */
const token = (
  process.env.TUNNEL_TOKEN?.trim() ||
  (existsSync(tokenPath) ? readFileSync(tokenPath, "utf8").trim() : "")
).replace(/^cloudflared tunnel run --token\s+/, "");
const tokenMode = token.length > 0;

/** Best-effort hostname from a dashboard token (base64 JSON). */
function hostnameFromToken(t) {
  try {
    const json = JSON.parse(Buffer.from(t, "base64").toString("utf8"));
    const h = typeof json.hostname === "string" ? json.hostname : "";
    const fromIngress = Array.isArray(json.ingress) ? json.ingress.find((r) => r?.hostname)?.hostname : "";
    return h || fromIngress || "";
  } catch {
    return "";
  }
}

function fail(msg) {
  console.error(`[tunnel] ${msg}`);
  process.exit(1);
}

/** cloudflared may be on PATH or only in its default install dir. */
function findCloudflared() {
  const probe = spawnSync("cloudflared", ["--version"], { stdio: "ignore" });
  if (!probe.error && probe.status === 0) return "cloudflared";
  const candidates =
    process.platform === "win32"
      ? [
          join(process.env.ProgramFiles ?? "C:\\Program Files", "cloudflared", "cloudflared.exe"),
          join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "cloudflared", "cloudflared.exe"),
        ]
      : ["/usr/local/bin/cloudflared", "/opt/homebrew/bin/cloudflared", "/usr/bin/cloudflared"];
  return candidates.find((p) => existsSync(p)) ?? null;
}

const cf = findCloudflared();
if (!cf) {
  fail(
    [
      "cloudflared was not found.",
      "  Windows:  winget install --id Cloudflare.cloudflared",
      "  macOS:    brew install cloudflare/cloudflared/cloudflared",
      "  Linux:    https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/",
    ].join("\n"),
  );
}

function cfRun(args, opts = {}) {
  return spawnSync(cf, args, { encoding: "utf8", ...opts });
}

// --- 1. origin cert (from `cloudflared tunnel login`) — CERT mode only -----
if (!tokenMode && !existsSync(certPath)) {
  fail(
    [
      `no origin cert at ${certPath}.`,
      "Run this once, then pick your domain's zone in the browser window:",
      "  cloudflared tunnel login",
      "or use a dashboard token instead: save it to .cloudflared/token",
      "and re-run: npm run tunnel:named",
    ].join("\n"),
  );
}

// --- 2. setup on first run (CERT mode only) --------------------------------
let hostname = process.env.TUNNEL_HOSTNAME ?? (tokenMode ? hostnameFromToken(token) : "");
let configExists = existsSync(configPath);

if (!tokenMode && !configExists && !hostname) {
  if (process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    hostname = (await rl.question(`Public hostname to expose (e.g. megaboa.example.com): `)).trim();
    rl.close();
  }
  if (!hostname) {
    fail("TUNNEL_HOSTNAME is required on first run, e.g.\n  TUNNEL_HOSTNAME=megaboa.example.com npm run tunnel:named");
  }
}

if (!tokenMode && !configExists) {
  mkdirSync(cfDir, { recursive: true });
  const credPath = join(cfDir, `${TUNNEL_NAME}.json`);

  // 2a. create the tunnel (reuse if the name already exists)
  let tunnelId = "";
  const created = cfRun(["tunnel", "create", "--credentials-file", credPath, TUNNEL_NAME]);
  const createOut = `${created.stdout ?? ""}${created.stderr ?? ""}`;
  const idMatch = createOut.match(/with id ([0-9a-f-]{36})/i);
  if (idMatch) {
    tunnelId = idMatch[1];
    console.log(`[tunnel] created tunnel ${TUNNEL_NAME} (${tunnelId})`);
  } else {
    // name collision (deleted config, tunnel kept) — look it up instead
    const listed = cfRun(["tunnel", "list", "--output", "json"]);
    try {
      const tunnels = JSON.parse(listed.stdout ?? "[]");
      tunnelId = tunnels.find((t) => t.name === TUNNEL_NAME)?.id ?? "";
    } catch {
      /* fall through to the error below */
    }
    if (!tunnelId) {
      fail(`could not create or find tunnel "${TUNNEL_NAME}":\n${createOut}`);
    }
    if (!existsSync(credPath)) {
      fail(
        [
          `tunnel "${TUNNEL_NAME}" exists but its credentials file is missing.`,
          `Retrieve it or delete the tunnel:  cloudflared tunnel delete ${TUNNEL_NAME}`,
        ].join("\n"),
      );
    }
    console.log(`[tunnel] reusing existing tunnel ${TUNNEL_NAME} (${tunnelId})`);
  }

  // 2b. DNS route: <hostname> -> <id>.cfargotunnel.com
  const routed = cfRun(["tunnel", "route", "dns", TUNNEL_NAME, hostname]);
  const routeOut = `${routed.stdout ?? ""}${routed.stderr ?? ""}`;
  if (routed.status !== 0 && !/already exists|overwrites/i.test(routeOut)) {
    fail(
      [
        `DNS routing failed for ${hostname}:`,
        routeOut.trim(),
        "Is the hostname's zone on THIS Cloudflare account? (cloudflared tunnel login)",
        "An existing record can be replaced with: cloudflared tunnel route dns -f",
      ].join("\n"),
    );
  }
  console.log(`[tunnel] routed ${hostname} -> ${tunnelId}.cfargotunnel.com`);

  // 2c. project-local config (gitignored)
  const cfg = [
    `# Generated by scripts/tunnel-named.mjs — safe to delete (auto-regenerated).`,
    `tunnel: ${tunnelId}`,
    `credentials-file: ${credPath.replaceAll("\\", "/")}`,
    `ingress:`,
    `  - hostname: ${hostname}`,
    `    service: ${localUrl}`,
    `  - service: http_status:404`,
    ``,
  ].join("\n");
  writeFileSync(configPath, cfg, "utf8");
  console.log(`[tunnel] wrote ${configPath}`);
  configExists = true;
} else if (configExists) {
  const cfg = readFileSync(configPath, "utf8");
  hostname = cfg.match(/^\s*hostname:\s*(\S+)/m)?.[1] ?? hostname;
  console.log(`[tunnel] using existing config (hostname: ${hostname || "unknown"})`);
}

// --- 3. build the SPA if dist/ is missing ---------------------------------
if (!existsSync(join(root, "dist", "index.html"))) {
  console.log("[tunnel] no dist/ build found - running `npm run build` first...");
  const build = spawnSync("npm", ["run", "build"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (build.status !== 0) fail("build failed - fix the errors above and retry.");
}

// --- 4. production server (loopback only) ---------------------------------
const tsxCli = join(root, "node_modules", "tsx", "dist", "cli.mjs");
if (!existsSync(tsxCli)) fail("missing dependency: node_modules/tsx - run `npm install` first.");

const server = spawn(process.execPath, [tsxCli, "server/index.ts"], {
  cwd: root,
  env: { ...process.env, NODE_ENV: "production", PORT },
  stdio: ["ignore", "inherit", "inherit"],
});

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

// --- 5. run the named tunnel ----------------------------------------------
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

const tunnel = tokenMode
  ? spawn(cf, ["tunnel", "run", "--token", token], { cwd: root, stdio: ["ignore", "pipe", "pipe"] })
  : spawn(cf, ["tunnel", "run", "--config", configPath], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
children.push(tunnel);
if (tokenMode) console.log(`[tunnel] token mode — hostname/DNS owned by the Cloudflare dashboard${hostname ? ` (${hostname})` : ""}`);

let announced = false;
const onChunk = (buf) => {
  const text = buf.toString();
  process.stdout.write(text.startsWith("[cf]") ? text : `[cf] ${text}`);
  if (!announced && /Registered tunnel connection|Updated to new configuration/i.test(text)) {
    announced = true;
    console.log(
      [
        "",
        `[tunnel] local:  ${localUrl}`,
        `[tunnel] public: ${hostname ? `https://${hostname}` : "(see Cloudflare dashboard: Networks > Tunnels)"}`,
        "[tunnel] Ctrl+C to stop both the server and the tunnel.",
        "",
      ].join("\n"),
    );
  }
};
tunnel.stdout.on("data", onChunk);
tunnel.stderr.on("data", onChunk);
tunnel.on("exit", (code) => {
  if (!announced) fail(`cloudflared exited early (code ${code}) before registering a connection.`);
  console.log(`[tunnel] cloudflared exited (code ${code})`);
  shutdown(code ?? 0);
});
server.on("exit", (code) => {
  console.log(`[tunnel] server exited (code ${code})`);
  shutdown(code ?? 0);
});
