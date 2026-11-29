import test from "node:test";
import assert from "node:assert/strict";
import { jobFailure } from "../errors.js";
import { inspectRuntime } from "../runtime.js";
import { createApp } from "../server.js";
import { JobStore } from "../jobs.js";

test("job errors identify missing packages, browser permissions, source and provider failures", () => {
  assert.equal(jobFailure(Object.assign(new Error("Cannot find package playwright"), { code: "ERR_MODULE_NOT_FOUND" })).code, "SETUP_REQUIRED");
  assert.equal(jobFailure(new Error("Could not start Chromium: spawn EPERM")).code, "BROWSER_PERMISSIONS");
  assert.equal(jobFailure(new Error("Playwright Chromium is not installed")).code, "BROWSER_MISSING");
  assert.equal(jobFailure(new Error("Source returned HTTP 404.")).code, "SOURCE_HTTP_404");
  assert.equal(jobFailure(new Error("The page is disallowed by robots.txt")).code, "ROBOTS_DISALLOWED");
  assert.equal(jobFailure(new Error("Could not verify robots.txt redirects")).code, "ROBOTS_UNAVAILABLE");
  const error = new Error("OpenAI request failed: incorrect key fixture-secret", { cause: { status: 401 } });
  const failure = jobFailure(error);
  assert.equal(failure.code, "AI_AUTH");
  assert.equal(JSON.stringify(failure).includes("fixture-secret"), false);
  assert.equal(jobFailure(new Error("OpenAI request failed", { cause: { status: 404 } })).code, "AI_MODEL");
  assert.equal(jobFailure(new Error("OpenAI request failed: insufficient_quota", { cause: { status: 429 } })).retryable, false);
  assert.equal(jobFailure(new Error("OpenAI request failed", { cause: { status: 429 } })).retryable, true);
});

test("runtime distinguishes missing dependencies, missing browser and installed runtime", async () => {
  const absent = await inspectRuntime({ importer: async () => { throw new Error("not installed"); } });
  assert.equal(absent.ready, false);
  assert.deepEqual(absent.missing, ["playwright", "cheerio", "openai"]);
  const importer = async (name) => name === "playwright" ? { chromium: { executablePath: () => "/fixture/chromium" } } : {};
  assert.equal((await inspectRuntime({ importer, exists: () => false })).ready, false);
  assert.equal((await inspectRuntime({ importer, exists: () => true })).ready, true);
});

test("incomplete setup rejects a job with an actionable error before queuing it", async () => {
  const store = new JobStore({ runner: async () => { throw new Error("must not run"); } });
  const app = createApp({ store, runtimeCheck: async () => ({ ready: false, missing: ["playwright"], message: "Missing playwright. Run npm run setup." }) });
  await new Promise((resolve) => app.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.address().port}`;
  try {
    const session = await (await fetch(base + "/api/session")).json();
    assert.equal(session.runtime.ready, false);
    const response = await fetch(base + "/api/jobs", { method: "POST", headers: { "Content-Type": "application/json", "X-Workspace-Token": session.token }, body: JSON.stringify({ urls: ["https://example.com"], mode: "extract" }) });
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.code, "SETUP_REQUIRED");
    assert.match(body.error, /npm run setup/);
    assert.equal(store.jobs.length, 0);
  } finally { app.closeAllConnections(); await new Promise((resolve) => app.close(resolve)); }
});
