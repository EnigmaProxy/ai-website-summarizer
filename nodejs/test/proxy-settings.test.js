import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ProxySettings } from "../proxy-settings.js";
import { createApp } from "../server.js";
import { JobStore } from "../jobs.js";

test("proxy settings persist separately, mask passwords, and preserve or replace them", () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "enigma-proxy-"));
  try {
    const settings = new ProxySettings({ directory });
    assert.equal(settings.public().configured, false);
    const saved = settings.update({ server: "http://proxy.example:12321", username: "test-user", password: "fixture-password" });
    assert.equal(saved.hasPassword, true);
    assert.equal("password" in saved, false);
    assert.equal(new ProxySettings({ directory }).get().password, "fixture-password");
    settings.update({ server: "http://proxy.example:12322", username: "test-user", password: "" });
    assert.equal(settings.get().password, "fixture-password");
    settings.update({ server: "http://proxy.example:12322", username: "test-user", password: "replacement" });
    assert.equal(settings.get().password, "replacement");
    for (const server of ["file:///tmp/proxy", "http://user:pass@proxy.example", "http://proxy.example/path", "http://proxy.example/?password=x"]) assert.throws(() => settings.update({ server, username: "", password: "" }));
    assert.throws(() => settings.update({ server: "socks5://proxy.example:1080", username: "test", password: "test" }), /Authenticated SOCKS5/);
    assert.throws(() => settings.update({ server: "http://proxy.example", username: 12 }), /Username/);
    settings.update({ server: "socks5://proxy.example:1080", username: "", password: "" });
    assert.equal(settings.get().username, "");
    assert.equal(settings.get().server, "socks5://proxy.example:1080");
    settings.update({ clear: true });
    assert.equal(settings.get(), null);
    assert.equal(fs.existsSync(path.join(directory, "proxy.json")), false);
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
});

test("proxy API requires token, never returns password, and updates readiness immediately", async () => {
  const store = new JobStore({ runner: async () => ({}) });
  store.paused = true;
  const settings = new ProxySettings();
  const app = createApp({ store, proxySettings: settings, validate: async (url) => url });
  await new Promise((resolve) => app.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${app.address().port}`;
  try {
    const session = await (await fetch(`${base}/api/session`)).json();
    const headers = { "X-Workspace-Token": session.token, "Content-Type": "application/json" };
    const post = (route, body) => fetch(base + route, { method: "POST", headers, body: JSON.stringify(body) });
    assert.equal((await fetch(`${base}/api/proxy`)).status, 401);
    assert.equal((await post("/api/jobs", { urls: ["https://example.com"], mode: "extract", useProxy: true })).status, 400);
    const saved = await post("/api/proxy", { server: "http://proxy.example:12321", username: "test", password: "not-a-real-password" });
    assert.equal(saved.status, 200);
    assert.equal((await saved.text()).includes("not-a-real-password"), false);
    const read = await (await fetch(`${base}/api/proxy`, { headers })).json();
    assert.equal(read.hasPassword, true);
    assert.equal(read.password, undefined);
    const updatedSession = await (await fetch(`${base}/api/session`)).json();
    assert.equal(updatedSession.proxyReady, true);
    assert.equal(JSON.stringify(updatedSession).includes("not-a-real-password"), false);
    assert.equal((await post("/api/jobs", { urls: ["https://example.com"], mode: "extract", useProxy: true })).status, 201);
    const exported = await (await fetch(`${base}/api/export`, { headers })).text();
    assert.equal(exported.includes("not-a-real-password"), false);
    assert.equal(exported.includes("proxy.example"), false);
    await post("/api/proxy", { clear: true });
    assert.equal(settings.get(), null);
  } finally { app.closeAllConnections(); await new Promise((resolve) => app.close(resolve)); }
});
