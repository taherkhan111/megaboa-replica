import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Production launcher — runs the API server with NODE_ENV=production so it
 * also serves the built SPA from dist/ (run `npm run build` first).
 * Usage: npm start   →  http://127.0.0.1:5174 (PORT to override).
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = join(root, "node_modules", "tsx", "dist", "cli.mjs");
const dist = join(root, "dist", "index.html");

if (!existsSync(tsxCli)) {
  console.error('Missing dependency: node_modules/tsx — run "npm install" first.');
  process.exit(1);
}
if (!existsSync(dist)) {
  console.error('Missing build: dist/index.html — run "npm run build" first.');
  process.exit(1);
}

const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
  cwd: root,
  env: { ...process.env, NODE_ENV: "production" },
  stdio: "inherit",
});
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
