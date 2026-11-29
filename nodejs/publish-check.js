// Inspect publishable files without ever printing matched secret values.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const git = (...args) => {
  try { return execFileSync("git", args, { cwd, maxBuffer: 64 * 1024 * 1024 }); }
  catch {
    console.error("Publication check could not read Git. Run it from a normal terminal with Git installed; the check has not passed.");
    process.exit(1);
  }
};
const privatePath = /(?:^|\/)(?:\.env(?:\..+)?|\.npmrc|\.pypirc|(?:id_rsa|id_ed25519)(?:\.pub)?|(?:proxy|jobs)\.json)$|\.(?:pem|key|p12|pfx|log)$/i;
const localPath = /(?:^|\/)(?:node_modules|\.venv|venv|__pycache__|output|data|test-results|playwright-report|\.aws|\.codex|\.agents)(?:\/|$)/;
const signatures = [
  /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/,
  /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{24,}/,
  /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[0-9A-Z]{16})/,
];
let failures = 0;
let scanned = 0;
function inspect(name, bytes, label = name) {
  scanned++;
  if ((privatePath.test(name) && !/(?:^|\/)\.env\.example$/.test(name)) || localPath.test(name)) {
    console.error(`Private/local file must not be published: ${label}`);
    failures++;
  }
  if (bytes.includes(0)) return; // Binary assets are reviewed visually.
  const text = bytes.toString("utf8");
  if (signatures.some((pattern) => pattern.test(text))) {
    console.error(`Possible credential in ${label}; inspect privately (value withheld).`);
    failures++;
  }
}

const names = new Set(git("ls-files", "--cached", "--others", "--exclude-standard", "-z").toString("utf8").split("\0").filter(Boolean));
for (const name of names) {
  const filename = path.join(cwd, name);
  if (fs.existsSync(filename) && fs.statSync(filename).isFile()) inspect(name, fs.readFileSync(filename));
}
// Check the index too: a clean working copy can hide an older staged secret.
for (const name of git("diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z").toString("utf8").split("\0").filter(Boolean)) {
  inspect(name, git("show", `:${name}`), `staged:${name}`);
}
if (process.argv.includes("--history")) {
  for (const line of git("rev-list", "--objects", "--all").toString("utf8").trim().split("\n")) {
    const split = line.indexOf(" ");
    if (split < 0) continue;
    const oid = line.slice(0, split);
    const name = line.slice(split + 1);
    if (git("cat-file", "-t", oid).toString().trim() === "blob") inspect(name, git("cat-file", "blob", oid), `history:${oid.slice(0, 8)}:${name}`);
  }
}
console.log(`Publication check: ${scanned} files/versions inspected; ${failures} findings. Pattern checks do not replace manual review of data and screenshots.`);
if (failures) process.exitCode = 1;
