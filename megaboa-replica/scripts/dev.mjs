import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Runs the API server (tsx watch) and the Vite dev server together with
 * prefixed output:  [api] …  [web] …
 * Stop with Ctrl+C — both children are terminated.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = join(root, "node_modules", "tsx", "dist", "cli.mjs");
const viteBin = join(root, "node_modules", "vite", "bin", "vite.js");

for (const file of [tsxCli, viteBin]) {
  if (!existsSync(file)) {
    console.error(`Missing dependency: ${file} — run "npm install" first.`);
    process.exit(1);
  }
}

function run(label, args) {
  const child = spawn(process.execPath, args, { cwd: root, env: process.env });
  const tag = `\x1b[36m[${label}]\x1b[0m `;
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (chunk) => {
      buf += chunk.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? "";
      for (const line of lines) out.write(tag + line + "\n");
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", (code, signal) => {
    console.log(`${tag}exited (${signal ?? code})`);
  });
  return child;
}

const api = run("api", [tsxCli, "watch", "server/index.ts"]);
const web = run("web", [viteBin]);

function shutdown() {
  api.kill();
  web.kill();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
