import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { JobStore, jobsCsv, jobMarkdown } from "../jobs.js";
import { isPublicAddress, validatePublicUrl } from "../network.js";
import { createApp } from "../server.js";

async function settled(store) {
  const deadline = Date.now() + 3000;
  while (store.active.size || store.jobs.some((j) => j.status === "queued")) {
    if (Date.now() > deadline) throw new Error("Queue did not settle.");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
const input = (url = "https://example.com/") => ({ url, mode: "extract", useProxy: false, collection: "Tests" });
const result = { title: "Fixture", url: "https://example.com/", content: "Readable fixture text.", words: 3, links: [], metadata: {}, fetchedAt: "2026-01-01T00:00:00Z", summary: null };

test("public URL policy blocks local, mapped, reserved and mixed DNS answers", async () => {
  for (const ip of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "100.64.0.1", "172.16.0.1", "192.168.1.1", "0.0.0.0", "::1", "::ffff:127.0.0.1", "fc00::1", "2001:db8::1"]) assert.equal(isPublicAddress(ip), false, ip);
  assert.equal(isPublicAddress("8.8.8.8"), true);
  assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
  for (const ip of ["192.88.99.1", "2001::1", "2001:0000::1", "2001:1::1", "2001:0DB8::1", "2002:0808:0808::1", "3fff::1"]) assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ["198.51.101.1", "203.0.114.1", "2001:4860:4860::8888"]) assert.equal(isPublicAddress(ip), true, ip);
  for (const url of ["file:///etc/passwd", "http://127.1", "http://2130706433", "http://[::1]", "https://user:pass@example.com", "http://example.com:9999"]) await assert.rejects(validatePublicUrl(url));
  await assert.rejects(validatePublicUrl("https://example.com", async () => [{ address: "8.8.8.8" }, { address: "127.0.0.1" }]), /private/);
  assert.equal(await validatePublicUrl("https://example.com/a#fragment", async () => [{ address: "8.8.8.8" }]), "https://example.com/a");
});

test("queue bounds parallel work, retries failures, and persists results", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "enigma-jobs-"));
  let active = 0; let peak = 0; let calls = 0;
  const store = new JobStore({ directory, retryDelay: 1, runner: async (job) => {
    calls++; active++; peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 10)); active--;
    if (job.url === "https://example0.com/" && job.attempts === 1) throw new Error("temporary error");
    return result;
  } });
  try {
    store.add(Array.from({ length: 4 }, (_, i) => input(`https://example${i}.com/`)));
    await settled(store);
    assert.ok(peak <= 2);
    assert.equal(peak, 2);
    assert.equal(calls, 5);
    assert.equal(store.jobs.filter((j) => j.status === "completed").length, 4);
    assert.equal(new JobStore({ directory }).jobs.length, 4);
    assert.match(jobMarkdown(store.jobs[0]), /Readable fixture text/);
  } finally { store.close(); fs.rmSync(directory, { recursive: true, force: true }); }
});

test("pause, cancellation, retries and deletion preserve job state", async () => {
  const store = new JobStore({ runner: async (_job, signal) => {
    await new Promise((resolve) => signal.addEventListener("abort", resolve, { once: true }));
    throw new Error("cancelled");
  } });
  store.paused = true;
  const [job] = store.add([input()]);
  assert.equal(job.status, "queued");
  store.action(job.id, "cancel");
  store.action(job.id, "retry");
  assert.equal(job.status, "queued");
  store.paused = false; store.pump();
  assert.equal(job.status, "running");
  store.action(job.id, "cancel");
  await settled(store);
  assert.equal(job.status, "cancelled");
  store.action(job.id, "delete");
  assert.equal(store.jobs.length, 0);
  store.close();
});

test("server restarts mark pending work interrupted without resubmitting paid AI calls", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "enigma-restart-"));
  try {
    fs.writeFileSync(path.join(directory, "jobs.json"), JSON.stringify([{ ...input(), id: "saved", status: "running" }]));
    const restored = new JobStore({ directory });
    assert.equal(restored.jobs[0].status, "interrupted");
    assert.equal(restored.active.size, 0);
    restored.close();
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test("same-origin work is serialized and permanent failures are not retried", async () => {
  let active = 0; let peak = 0; let calls = 0;
  const store = new JobStore({ retryDelay: 1, runner: async () => {
    calls++; active++; peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, 5)); active--;
    throw new Error("Source returned HTTP 404.");
  } });
  store.add([input("https://example.com/a"), input("https://example.com/b")]);
  await settled(store);
  assert.equal(peak, 1);
  assert.equal(calls, 2);
  assert.ok(store.jobs.every((job) => job.status === "failed" && job.attempts === 1));
  store.close();
});

test("CSV exports neutralize formula cells and quote embedded characters", () => {
  const csv = jobsCsv([{ ...input(), status: "completed", collection: '=HYPERLINK("bad")', result: { title: "a,b", words: 2 } }]);
  assert.match(csv, /'\=HYPERLINK/);
  assert.match(csv, /"a,b"/);
  assert.match(csv, /""bad""/);
});

test("API protects mutations, validates bodies, and supports end-to-end job/export actions", async () => {
  const store = new JobStore({ runner: async () => result });
  const app = createApp({ store, validate: async (url) => new URL(url).href });
  await new Promise((resolve) => app.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.address().port}`;
  try {
    const session = await (await fetch(`${base}/api/session`)).json();
    assert.equal(typeof session.token, "string");
    assert.equal("apiKey" in session, false);
    assert.equal((await fetch(`${base}/api/jobs`)).status, 401);
    assert.equal((await fetch(`${base}/api/session`, { headers: { Origin: "https://evil.test" } })).status, 403);
    assert.equal((await fetch(`${base}/api/session`, { headers: { "Sec-Fetch-Site": "cross-site" } })).status, 403);
    const invalidHostStatus = await new Promise((resolve, reject) => {
      const request = http.get(`${base}/api/session`, { headers: { Host: "evil.test" } }, (response) => { response.resume(); resolve(response.statusCode); });
      request.on("error", reject);
    });
    assert.equal(invalidHostStatus, 403);
    const headers = { "X-Workspace-Token": session.token, "Content-Type": "application/json" };
    assert.equal((await fetch(`${base}/api/jobs`, { method: "POST", headers, body: JSON.stringify({ padding: "x".repeat(32_000) }) })).status, 413);
    assert.equal((await fetch(`${base}/api/jobs`, { method: "POST", headers, body: "null" })).status, 400);
    assert.equal((await fetch(`${base}/api/jobs`, { method: "POST", headers, body: JSON.stringify({ urls: [], mode: "extract" }) })).status, 400);
    const response = await fetch(`${base}/api/jobs`, { method: "POST", headers, body: JSON.stringify({ urls: ["https://example.com", "https://example.com"], mode: "extract" }) });
    assert.equal(response.status, 201);
    const { ids } = await response.json(); assert.equal(ids.length, 1);
    await settled(store);
    const list = await (await fetch(`${base}/api/jobs`, { headers })).json();
    assert.equal(list.jobs[0].status, "completed");
    assert.equal(list.jobs[0].result.content, undefined);
    const detail = await (await fetch(`${base}/api/jobs/${ids[0]}`, { headers })).json();
    assert.equal(detail.result.content, result.content);
    const markdown = await (await fetch(`${base}/api/export?format=md`, { headers })).text();
    assert.match(markdown, /Readable fixture text/);
    assert.equal((await fetch(`${base}/api/export?format=html`, { headers })).status, 400);
    const page = await fetch(base);
    assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);
    assert.equal(page.headers.get("cross-origin-resource-policy"), "same-origin");
    assert.equal(page.headers.get("x-frame-options"), "DENY");
    assert.match(await page.text(), /Your web, distilled/);
    await fetch(`${base}/api/jobs/${ids[0]}/delete`, { method: "POST", headers, body: "{}" });
    assert.equal(store.jobs.length, 0);
  } finally { app.closeAllConnections(); await new Promise((resolve) => app.close(resolve)); }
});
