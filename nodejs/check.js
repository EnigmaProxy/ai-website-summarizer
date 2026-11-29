import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url));
for (const directory of [".", "public", "test"]) {
  for (const entry of readdirSync(new URL(`${directory}/`, import.meta.url))) {
    if (!entry.endsWith(".js")) continue;
    const result = spawnSync(process.execPath, ["--check", `${directory}/${entry}`], { cwd: root, stdio: "inherit" });
    if (result.status !== 0) process.exit(result.status || 1);
  }
}
console.log("All JavaScript syntax checks passed.");
