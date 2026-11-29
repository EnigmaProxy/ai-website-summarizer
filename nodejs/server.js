import "./env.js";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { JobStore, jobMarkdown, jobsCsv } from "./jobs.js";
import { validatePublicUrl } from "./network.js";
import { ProxySettings } from "./proxy-settings.js";
import { inspectRuntime } from "./runtime.js";

const root = path.dirname(fileURLToPath(import.meta.url));
const assets = new Map([["/", ["index.html", "text/html"]], ["/app.js", ["app.js", "text/javascript"]], ["/styles.css", ["styles.css", "text/css"]]]);
export function createApp({ store, validate = validatePublicUrl, proxySettings = new ProxySettings({ directory: store ? store.directory : path.join(root, "data") }), runtimeCheck = store ? async () => ({ ready: true, missing: [], browserReady: true, message: "Test runtime" }) : inspectRuntime } = {}) {
  const runtime = Promise.resolve().then(runtimeCheck);
  store ??= new JobStore({ directory: path.join(root, "data"), runner: async (job, signal) => {
    const { researchPage } = await import("./research.js");
    return researchPage(job, signal, { proxy: job.useProxy ? proxySettings.get() : null });
  } });
  const token = randomBytes(32).toString("hex");
  const send = (res, status, data, type = "application/json") => {
    res.writeHead(status, { "Content-Type": `${type}; charset=utf-8` });
    res.end(type === "application/json" ? JSON.stringify(data) : data);
  };
  const server = http.createServer(async (req, res) => {
    res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    try {
      // Loopback only, including Host validation against DNS rebinding.
      if (req.headers["sec-fetch-site"] === "cross-site") return send(res, 403, { error: "Cross-site requests are not allowed." });
      const host = req.headers.host;
      const expectedPort = server.address()?.port;
      if (![`127.0.0.1:${expectedPort}`, `localhost:${expectedPort}`].includes(host)) return send(res, 403, { error: "Invalid host." });
      if (req.headers.origin && ![`http://127.0.0.1:${expectedPort}`, `http://localhost:${expectedPort}`].includes(req.headers.origin)) return send(res, 403, { error: "Invalid origin." });
      const url = new URL(req.url, `http://${host}`);
      if (req.method === "GET" && assets.has(url.pathname)) {
        const [filename, type] = assets.get(url.pathname);
        return send(res, 200, fs.readFileSync(path.join(root, "public", filename)), type);
      }
      if (req.method === "GET" && url.pathname === "/api/session") {
        return send(res, 200, { token, aiReady: Boolean(process.env.OPENAI_API_KEY?.trim()), proxyReady: Boolean(proxySettings.get()), model: process.env.OPENAI_MODEL || "gpt-6.2-sol", concurrency: store.concurrency, runtime: await runtime });
      }
      const supplied = Buffer.from(req.headers["x-workspace-token"] || "");
      const expected = Buffer.from(token);
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return send(res, 401, { error: "Refresh the dashboard to reconnect." });
      if (req.method === "GET" && url.pathname === "/api/proxy") return send(res, 200, proxySettings.public());
      if (req.method === "GET" && url.pathname === "/api/jobs") return send(res, 200, { jobs: store.jobs.map((job) => ({ ...job, result: job.result ? { title: job.result.title, words: job.result.words, summary: job.result.summary } : undefined })), paused: store.paused });
      const detail = url.pathname.match(/^\/api\/jobs\/([\w-]+)$/);
      if (req.method === "GET" && detail) {
        const job = store.jobs.find((j) => j.id === detail[1]);
        return job ? send(res, 200, job) : send(res, 404, { error: "Job not found." });
      }
      if (req.method === "GET" && url.pathname === "/api/export") {
        const jobs = url.searchParams.has("id") ? store.jobs.filter((j) => j.id === url.searchParams.get("id")) : store.jobs;
        const format = url.searchParams.get("format") || "json";
        if (!["json", "md", "csv"].includes(format)) return send(res, 400, { error: "Unknown export format." });
        res.setHeader("Content-Disposition", `attachment; filename="enigma-research.${format}"`);
        return send(res, 200, format === "json" ? jobs : format === "csv" ? jobsCsv(jobs) : jobs.map(jobMarkdown).join("\n---\n\n"), format === "json" ? "application/json" : format === "csv" ? "text/csv" : "text/markdown");
      }
      if (req.method !== "POST") return send(res, 404, { error: "Not found." });
      if (!req.headers["content-type"]?.startsWith("application/json")) return send(res, 415, { error: "Send application/json." });
      if (Number(req.headers["content-length"]) > 32_000) return send(res, 413, { error: "Request exceeds 32 KB." });
      req.setEncoding("utf8");
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (Buffer.byteLength(body) > 32_000) return send(res, 413, { error: "Request exceeds 32 KB." });
      }
      let input;
      try { input = JSON.parse(body); } catch { return send(res, 400, { error: "Invalid JSON." }); }
      if (!input || typeof input !== "object" || Array.isArray(input)) return send(res, 400, { error: "Send a JSON object." });
      if (url.pathname === "/api/proxy") return send(res, 200, proxySettings.update(input));
      if (url.pathname === "/api/jobs") {
        if (input.useProxy !== undefined && typeof input.useProxy !== "boolean") throw new Error("useProxy must be a boolean.");
        if (input.collection !== undefined && typeof input.collection !== "string") throw new Error("Collection must be text.");
        if (!Array.isArray(input.urls) || !input.urls.length || input.urls.length > 25 || input.urls.some((v) => typeof v !== "string" || v.length > 2048)) throw new Error("Add between 1 and 25 URLs, up to 2,048 characters each.");
        if (!["extract", "summary"].includes(input.mode)) throw new Error("Choose extraction or AI summary.");
        const readiness = await runtime;
        if (!readiness.ready) return send(res, 503, { error: readiness.message, code: "SETUP_REQUIRED" });
        if (input.mode === "summary" && !process.env.OPENAI_API_KEY) throw new Error("Set OPENAI_API_KEY in the root .env or nodejs/.env and restart to use AI summaries.");
        if (input.useProxy && !proxySettings.get()) throw new Error("Save a proxy connection in Connections before enabling proxy research.");
        const urls = [...new Set(await Promise.all(input.urls.map((v) => validate(v.trim()))))];
        const collection = String(input.collection || "General research").trim().slice(0, 60) || "General research";
        const jobs = store.add(urls.map((url) => ({ url, mode: input.mode, useProxy: Boolean(input.useProxy), collection })));
        return send(res, 201, { ids: jobs.map((j) => j.id) });
      }
      if (url.pathname === "/api/queue") {
        if (typeof input.paused !== "boolean") throw new Error("paused must be a boolean.");
        store.paused = input.paused;
        store.pump();
        return send(res, 200, { paused: store.paused });
      }
      const match = url.pathname.match(/^\/api\/jobs\/([\w-]+)\/(retry|cancel|delete)$/);
      if (match) {
        if (match[2] === "retry") {
          const readiness = await runtime;
          if (!readiness.ready) return send(res, 503, { error: readiness.message, code: "SETUP_REQUIRED" });
        }
        store.action(match[1], match[2]); return send(res, 200, { ok: true });
      }
      return send(res, 404, { error: "Not found." });
    } catch (error) {
      if (["EACCES", "EPERM", "ENOENT", "ENOSPC", "EROFS", "EIO"].includes(error?.code)) {
        return send(res, 500, { error: "Could not access local workspace storage. Check disk space and file permissions." });
      }
      const message = error instanceof Error ? error.message : "Request failed.";
      return send(res, 400, { error: /ENOTFOUND|EAI_AGAIN/.test(message) ? "Could not resolve that website. Check the URL." : message });
    }
  });
  server.on("close", () => store.close());
  server.requestTimeout = 15_000;
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be between 1 and 65535.");
  const app = createApp();
  app.listen(port, "127.0.0.1", () => console.log(`\n  EnigmaProxy Research\n  Dashboard: http://127.0.0.1:${port}\n  Stop: Ctrl+C\n`));
  app.on("error", (error) => { console.error(error.code === "EADDRINUSE" ? `Port ${port} is busy. Set PORT in .env.` : "Dashboard failed to start."); process.exitCode = 1; });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { app.close(); app.closeAllConnections(); });
}
