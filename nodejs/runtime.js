import fs from "node:fs";

const packages = ["playwright", "cheerio", "openai"];
export async function inspectRuntime({ importer = (name) => import(name), exists = fs.existsSync } = {}) {
  const missing = [];
  let executable;
  for (const name of packages) {
    try {
      const module = await importer(name);
      if (name === "playwright") executable = module.chromium.executablePath();
    } catch { missing.push(name); }
  }
  const browserReady = Boolean(executable && exists(executable));
  const ready = !missing.length && browserReady;
  return {
    ready, missing, browserReady,
    message: missing.length ? `Missing runtime packages: ${missing.join(", ")}. Run npm run setup from the project folder, then restart.` :
      !browserReady ? "Chromium is missing. Run npm run setup from the project folder, then restart." : "Browser and extraction runtime are installed.",
  };
}
