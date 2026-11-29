import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { jobFailure } from "./errors.js";
const researchPage = async (...args) => (await import("./research.js")).researchPage(...args);

export class JobStore {
  constructor({ directory, runner = researchPage, concurrency = 2, retryDelay = 1500 } = {}) {
    this.directory = directory;
    this.runner = runner;
    this.concurrency = concurrency;
    this.retryDelay = retryDelay;
    this.jobs = [];
    this.active = new Map();
    this.paused = false;
    if (directory) {
      fs.mkdirSync(directory, { recursive: true });
      const filename = path.join(directory, "jobs.json");
      if (fs.existsSync(filename)) this.jobs = JSON.parse(fs.readFileSync(filename, "utf8"));
      for (const job of this.jobs) {
        if (["running", "queued"].includes(job.status)) {
          job.status = "interrupted";
          job.error = "Server restarted. Retry to resume this job.";
        }
      }
      this.save();
    }
  }
  save() {
    if (!this.directory) return;
    const filename = path.join(this.directory, "jobs.json");
    fs.writeFileSync(`${filename}.tmp`, JSON.stringify(this.jobs), { mode: 0o600 });
    fs.renameSync(`${filename}.tmp`, filename);
  }
  add(inputs) {
    if (this.jobs.length + inputs.length > 500) throw new Error("Workspace limit is 500 jobs. Delete older jobs first.");
    const jobs = inputs.map((input) => ({ id: randomUUID(), ...input, status: "queued", attempts: 0, createdAt: new Date().toISOString() }));
    this.jobs.unshift(...jobs);
    this.save();
    this.pump();
    return jobs;
  }
  pump() {
    if (this.paused) return;
    while (this.active.size < this.concurrency) {
      const busyOrigins = new Set(this.jobs.filter((item) => this.active.has(item.id)).map((item) => new URL(item.url).origin));
      const job = this.jobs.findLast((item) => item.status === "queued" && !busyOrigins.has(new URL(item.url).origin));
      if (!job) break;
      const controller = new AbortController();
      this.active.set(job.id, controller);
      void this.run(job, controller);
    }
  }
  async run(job, controller) {
    job.status = "running";
    job.startedAt = new Date().toISOString();
    this.save();
    const timeout = setTimeout(() => controller.abort(), 120_000);
    try {
      for (let attempt = 1; attempt <= 2; attempt++) {
        job.attempts = attempt;
        try {
          const result = await this.runner(job, controller.signal);
          if (!controller.signal.aborted) { job.result = result; job.status = "completed"; delete job.error; }
          break;
        } catch (error) {
          if (controller.signal.aborted) break;
          const failure = jobFailure(error);
          if (attempt === 2 || !failure.retryable) {
            job.status = "failed";
            job.error = failure.message;
            job.errorCode = failure.code;
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, this.retryDelay));
        }
      }
      if (controller.signal.aborted && job.status !== "cancelled") { job.status = "failed"; job.error = "Job exceeded its two-minute time limit."; }
    } finally {
      clearTimeout(timeout);
      job.finishedAt = new Date().toISOString();
      job.durationMs = Date.now() - Date.parse(job.startedAt);
      this.active.delete(job.id);
      this.save();
      this.pump();
    }
  }
  action(id, action) {
    const job = this.jobs.find((item) => item.id === id);
    if (!job) throw new Error("Job not found.");
    if (action === "delete") {
      this.active.get(id)?.abort();
      this.jobs = this.jobs.filter((item) => item.id !== id);
    } else if (action === "cancel" && ["queued", "running"].includes(job.status)) {
      job.status = "cancelled";
      job.finishedAt = new Date().toISOString();
      this.active.get(id)?.abort();
    } else if (action === "retry" && !this.active.has(id) && ["failed", "cancelled", "interrupted"].includes(job.status)) {
      job.status = "queued";
      job.attempts = 0;
      delete job.error;
      delete job.errorCode;
      delete job.finishedAt;
    } else throw new Error("Action is not available for this job.");
    this.save();
    this.pump();
  }
  close() { this.paused = true; for (const controller of this.active.values()) controller.abort(); }
}

export function jobMarkdown(job) {
  const r = job.result;
  if (!r) return `# ${job.url}\n\nStatus: ${job.status}\n`;
  const summary = r.summary;
  return `# ${r.title}\n\nSource: ${r.url}\nCollected: ${r.fetchedAt}\nConnection: ${job.useProxy ? "Proxy" : "Direct"}\n\n` +
    (summary ? `## Summary\n\n${summary.summary}\n\n## Key points\n\n${summary.key_points.map((p) => `- ${p}`).join("\n")}\n\nKeywords: ${summary.keywords.join(", ")}\n\n` : "") +
    `## Extracted content${r.truncated ? " (truncated to 50,000 characters)" : ""}\n\n${r.content}\n\n## Links\n\n${r.links.map((link) => `- ${link.text}: ${link.url}`).join("\n")}\n`;
}

export function jobsCsv(jobs) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return [["url", "title", "status", "collection", "connection", "words", "summary", "created_at"],
    ...jobs.map((j) => [j.url, j.result?.title, j.status, j.collection, j.useProxy ? "proxy" : "direct", j.result?.words, j.result?.summary?.summary, j.createdAt])]
    .map((row) => row.map(cell).join(",")).join("\r\n");
}
