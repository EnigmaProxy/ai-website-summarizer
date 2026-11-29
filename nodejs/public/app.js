const $ = (selector) => document.querySelector(selector);
const state = { jobs: [], session: null, view: "overview", filter: "all", collection: "", search: "", demo: false, paused: false, selected: null, limit: 20 };
const esc = (value = "") => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const safeUrl = (value) => { try { const u = new URL(value); return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : "#"; } catch { return "#"; } };
const date = (value) => new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const number = (value) => new Intl.NumberFormat(undefined, { notation: value >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(value);
const host = (value) => { try { return new URL(value).hostname.replace(/^www\./, ""); } catch { return value; } };
const labels = { completed: "Completed", queued: "Queued", running: "Researching", failed: "Failed", interrupted: "Interrupted", cancelled: "Cancelled" };
let toastTimer;
function toast(message) { $("#toast").textContent = message; $("#toast").hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $("#toast").hidden = true; }, 4500); }

async function api(url, data) {
  const response = await fetch(url, { method: data === undefined ? "GET" : "POST", headers: { "X-Workspace-Token": state.session?.token || "", ...(data === undefined ? {} : { "Content-Type": "application/json" }) }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed.");
  return result;
}

async function refresh() {
  try {
    if (!state.session) {
      state.session = await api("/api/session");
      connections();
      await loadProxy();
    }
    if (!state.demo) {
      const result = await api("/api/jobs");
      state.jobs = result.jobs;
      state.paused = result.paused;
      render();
    }
    $("#offline-banner").hidden = true;
  } catch {
    $("#offline-banner").hidden = false;
    state.session = null;
  }
}

function connections() {
  const s = state.session;
  $("#runtime-banner").hidden = s.runtime?.ready !== false;
  $("#runtime-banner").textContent = s.runtime?.ready === false ? s.runtime.message : "";
  $("#ai-status").textContent = s.aiReady ? "Configured" : "Not connected";
  $("#ai-status").className = `badge ${s.aiReady ? "completed" : "cancelled"}`;
  $("#proxy-status").textContent = s.proxyReady ? "Configured" : "Not connected";
  $("#proxy-status").className = `badge ${s.proxyReady ? "completed" : "cancelled"}`;
  $("#model-label").textContent = `Model: ${s.model}`;
  $("#proxy-help").textContent = s.proxyReady ? "Uses your saved connection and generated username unchanged." : "Save your proxy connection in Connections first.";
  $("#use-proxy").disabled = !s.proxyReady;
  $("#mode option[value=summary]").disabled = !s.aiReady;
}

function showProxy(settings) {
  state.session.proxyReady = settings.configured;
  $("#proxy-server").value = settings.server;
  $("#proxy-username").value = settings.username;
  $("#proxy-password").value = "";
  $("#proxy-password").placeholder = settings.hasPassword ? "Saved password - leave blank to keep" : "Enter your proxy password";
  $("#password-note").textContent = settings.hasPassword ? "Password saved locally. Leave blank to keep it, or enter a replacement." : "Saved locally on this device. Username and password may both be empty for unauthenticated proxies.";
  $("#clear-proxy").disabled = !settings.configured;
  if (!settings.configured) $("#use-proxy").checked = false;
  connections();
}
async function loadProxy() { showProxy(await api("/api/proxy")); }

$("#proxy-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("#proxy-error").hidden = true;
  $("#save-proxy").disabled = true;
  try {
    const settings = await api("/api/proxy", { server: $("#proxy-server").value, username: $("#proxy-username").value, password: $("#proxy-password").value });
    showProxy(settings);
    toast("Proxy connection saved. New jobs use it immediately.");
  } catch (error) { $("#proxy-error").textContent = error.message; $("#proxy-error").hidden = false; }
  finally { $("#save-proxy").disabled = false; }
});
$("#clear-proxy").addEventListener("click", async () => {
  try { showProxy(await api("/api/proxy", { clear: true })); $("#proxy-error").hidden = true; toast("Saved proxy connection removed."); }
  catch (error) { toast(error.message); }
});

function setView(view, collection = "") {
  state.view = view; state.collection = collection; state.filter = "all"; state.limit = 20;
  const names = { overview: ["Your web, distilled", "Turn websites into knowledge. Keep the insights, skip the noise.", "Overview"], library: [collection || "A place for every insight", "Everything you’ve collected, organized and ready to explore.", "Research library"], queue: ["Research in motion", "Follow your jobs from first request to finished insight.", "Job queue"], settings: ["Make the connection", "Your tools, connected. Your credentials, kept on the server.", "Connections"] };
  const [title, description, crumb] = names[view];
  $("#page-title").innerHTML = `${esc(title)}<span>.</span>`;
  $("#page-description").textContent = description;
  $("#breadcrumb-title").textContent = crumb;
  $("#page-eyebrow").textContent = view === "settings" ? "THE TOOLS BEHIND YOUR RESEARCH" : "A LITTLE CLARITY, AT SCALE";
  $("#settings-panel").hidden = view !== "settings";
  $("#research-panel").hidden = view === "settings";
  $("#overview-panel").hidden = view !== "overview";
  $("#bottom-banner").hidden = view === "settings";
  $("#list-title").innerHTML = `${view === "queue" ? "Job queue" : esc(collection || "Research library")} <span id="result-count">0</span>`;
  $("#list-subtitle").textContent = view === "queue" ? "Two workers. One place to keep track." : "A growing collection of things worth knowing.";
  document.body.className = `${view}-view`;
  document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  render();
}

function render() {
  const completed = state.jobs.filter((j) => j.status === "completed");
  const terminal = state.jobs.filter((j) => ["completed", "failed", "interrupted"].includes(j.status));
  const active = state.jobs.filter((j) => ["queued", "running"].includes(j.status));
  const rate = terminal.length ? Math.round(completed.length / terminal.length * 100) : 0;
  $("#stat-pages").textContent = number(completed.length);
  $("#stat-pages-note").textContent = completed.length ? `${state.jobs.length} jobs in your workspace` : "Your research starts here";
  $("#stat-words").textContent = number(completed.reduce((n, j) => n + (j.result?.words || 0), 0));
  $("#stat-rate").textContent = terminal.length ? `${rate}%` : "—";
  $("#stat-rate-note").textContent = `${terminal.length} finished jobs · cancelled excluded`;
  $("#rate-progress").style.width = `${rate}%`;
  $("#stat-time").textContent = completed.length ? `${(completed.reduce((n, j) => n + (j.durationMs || 0), 0) / completed.length / 1000).toFixed(1)}s` : "—";
  const activity = Array.from({ length: 10 }, (_, i) => completed.filter((j) => Math.floor((Date.now() - Date.parse(j.createdAt)) / 86400000) === 9 - i).length);
  const max = Math.max(1, ...activity);
  $("#activity-bars").innerHTML = activity.map((n) => `<span title="${n} pages"></span>`).join("");
  // Apply heights without inline HTML styles so the strict style CSP remains intact.
  $("#activity-bars").querySelectorAll("span").forEach((el, i) => { el.removeAttribute("style"); el.style.height = `${Math.max(3, Math.round(activity[i] / max * 29))}px`; });
  $("#library-count").textContent = state.jobs.length;
  $("#queue-count").textContent = active.length;
  $("#demo-banner").hidden = !state.demo;
  $("#toggle-queue").textContent = state.paused ? "▶ Resume queue" : "Ⅱ Pause queue";
  const collections = [...new Set(state.jobs.map((j) => j.collection))].sort();
  $("#collections").innerHTML = collections.length ? collections.slice(0, 8).map((c) => `<button class="collection-item ${state.collection === c ? "selected" : ""}" data-collection="${esc(c)}"><i></i><span>${esc(c)}</span><small>${state.jobs.filter((j) => j.collection === c).length}</small></button>`).join("") : '<div class="collection-empty">Your ideas, organized here.</div>';
  $("#collection-options").innerHTML = collections.map((c) => `<option value="${esc(c)}"></option>`).join("");
  const filtered = state.jobs.filter((j) => {
    if (state.collection && j.collection !== state.collection) return false;
    if (state.filter === "active" && !["running", "queued"].includes(j.status)) return false;
    if (state.filter === "failed" && !["failed", "cancelled", "interrupted"].includes(j.status)) return false;
    if (state.filter === "completed" && j.status !== "completed") return false;
    if (state.search && !`${j.url} ${j.result?.title || ""} ${j.collection} ${j.result?.summary?.summary || ""}`.toLowerCase().includes(state.search)) return false;
    return true;
  });
  $("#result-count").textContent = filtered.length;
  document.querySelectorAll("[data-filter]").forEach((b) => b.classList.toggle("active", b.dataset.filter === state.filter));
  const rowMarkup = filtered.slice(0, state.limit).map((j) => `<tr><td><div class="source-cell"><span class="source-icon">${j.mode === "summary" ? "✧" : "▤"}</span><button class="source-button" data-job="${esc(j.id)}"><strong>${esc(j.result?.title || host(j.url))}</strong><small>${esc(host(j.url))}${j.result?.words ? ` · ${number(j.result.words)} words` : ""}</small></button></div></td><td><span class="collection-chip">${esc(j.collection)}</span></td><td><span class="badge ${esc(j.status)}">${esc(labels[j.status] || j.status)}</span></td><td class="connection-cell ${j.useProxy ? "proxy" : ""}">${j.useProxy ? "◎ EnigmaProxy" : "↗ Direct"}</td><td>${esc(date(j.createdAt))}</td><td><button class="row-more" data-job="${esc(j.id)}" aria-label="Open research details">↗</button></td></tr>`).join("");
  if ($("#job-rows").innerHTML !== rowMarkup) $("#job-rows").innerHTML = rowMarkup;
  $("#empty-state").hidden = filtered.length > 0;
  $("#empty-state h3").textContent = state.jobs.length ? "No research matches this view." : "Your next insight starts here.";
  $("#empty-state p").textContent = state.jobs.length ? "Try a different search, collection, or status." : "Add a URL to extract content, or explore a sample workspace.";
  $("#preview-demo").hidden = state.jobs.length > 0;
  $("#showing-count").innerHTML = filtered.length ? `Showing ${Math.min(filtered.length, state.limit)} of ${filtered.length} ${filtered.length > state.limit ? '<button id="show-more" class="text-link"> · Show more</button>' : "research jobs"}` : "No research in this view";
}

function openResearch() {
  if (!state.session) return toast("Connecting to the workspace. Please try again shortly.");
  if (state.session.runtime?.ready === false) return toast(state.session.runtime.message);
  $("#form-error").hidden = true;
  if (state.collection) $("#collection-input").value = state.collection;
  $("#research-dialog").showModal();
  $("#urls").focus();
}

async function openDetail(id) {
  let job = state.jobs.find((j) => j.id === id);
  if (!job) return;
  try { if (!state.demo) job = await api(`/api/jobs/${encodeURIComponent(id)}`); }
  catch (e) { return toast(e.message); }
  state.selected = job;
  const r = job.result;
  $("#detail-title").textContent = r?.title || host(job.url);
  $("#detail-content").innerHTML = `<a href="${esc(safeUrl(r?.url || job.url))}" target="_blank" rel="noopener noreferrer">${esc(r?.url || job.url)} ↗</a><div class="detail-meta"><span class="badge ${esc(job.status)}">${esc(labels[job.status])}</span><span class="collection-chip">${esc(job.collection)}</span><span class="collection-chip">${job.useProxy ? "Proxy connection" : "Direct connection"}</span>${r ? `<span class="collection-chip">${number(r.words)} words</span>` : ""}</div>` +
    (job.error ? `<div class="notice error">${esc(job.error)}</div>` : "") +
    (r?.summary ? `<h3>Summary</h3><p>${esc(r.summary.summary)}</p><h3>Key points</h3><ul>${r.summary.key_points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul><div class="detail-meta">${r.summary.keywords.map((k) => `<span class="collection-chip">${esc(k)}</span>`).join("")}</div><p>${esc(r.summary.category)} · ${esc(r.summary.estimated_reading_time)}</p>` : r ? "<p>Extraction completed. AI was not requested for this job.</p>" : "<p>This job has no result yet. Close and reopen to refresh its status.</p>") +
    (r ? `<details ${r.summary ? "" : "open"}><summary>Extracted content${r.truncated ? " · truncated at 50,000 characters" : ""}</summary><div class="detail-content-text">${esc(r.content)}</div></details><details><summary>Page metadata</summary><pre>${esc(JSON.stringify(r.metadata, null, 2))}</pre></details><details><summary>Discovered links (${r.links.length})</summary><ul>${r.links.map((link) => `<li><a href="${esc(safeUrl(link.url))}" target="_blank" rel="noopener noreferrer">${esc(link.text || link.url)}</a></li>`).join("")}</ul></details>` : "") +
    `<div class="detail-actions">${["failed", "cancelled", "interrupted"].includes(job.status) ? '<button class="secondary" data-action="retry">↻ Retry job</button>' : ""}${["queued", "running"].includes(job.status) ? '<button class="secondary" data-action="cancel">Cancel job</button>' : ""}<button class="secondary" data-action="delete">Delete research</button></div>`;
  $("#copy-result").disabled = !r;
  $("#export-markdown").disabled = !r;
  if (!$("#detail-dialog").open) $("#detail-dialog").showModal();
}

function markdown(job) {
  const r = job.result;
  return `# ${r?.title || job.url}\n\nSource: ${job.url}\n${state.demo ? "\nIllustrative sample data.\n" : ""}\n` + (r?.summary ? `## Summary\n\n${r.summary.summary}\n\n## Key points\n\n${r.summary.key_points.map((p) => `- ${p}`).join("\n")}\n\n` : "") + (r ? `## Extracted content\n\n${r.content}\n` : `Status: ${job.status}\n`);
}

function download(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function exportJobs(format, id) {
  try {
    if (state.demo) {
      const jobs = id ? state.jobs.filter((j) => j.id === id) : state.jobs;
      const cell = (value) => { let text = String(value ?? ""); if (/^\s*[=+\-@\t\r]/.test(text)) text = `'${text}`; return `"${text.replaceAll('"', '""')}"`; };
      const csv = [["url", "title", "status", "collection", "words", "summary"], ...jobs.map((j) => [j.url, j.result?.title, j.status, j.collection, j.result?.words, j.result?.summary?.summary])].map((row) => row.map(cell).join(",")).join("\r\n");
      const content = format === "md" ? jobs.map(markdown).join("\n---\n") : format === "csv" ? csv : JSON.stringify(jobs, null, 2);
      download(content, `enigma-sample.${format}`, format === "csv" ? "text/csv" : "text/plain");
      return toast("Exported illustrative sample data.");
    }
    const response = await fetch(`/api/export?format=${format}${id ? `&id=${encodeURIComponent(id)}` : ""}`, { headers: { "X-Workspace-Token": state.session.token } });
    if (!response.ok) throw new Error("Could not export research.");
    download(await response.text(), `enigma-research.${format}`, response.headers.get("content-type"));
    toast("Research exported.");
  } catch (e) { toast(e.message); }
}

function loadDemo() {
  state.demo = true;
  state.search = "";
  $("#search").value = "";
  const samples = [
    ["The future of web research", "https://example.com/research", "Market intelligence", 2480, "A sample research note about turning public web pages into organized insights."],
    ["A practical guide to browser automation", "https://example.org/automation", "Developer resources", 1860, "An illustrative guide comparing browser-driven extraction and structured research workflows."],
    ["Building a better knowledge workflow", "https://example.com/knowledge", "Market intelligence", 3210, "A sample article on organizing extracted content into useful collections."],
    ["Understanding location-specific content", "https://example.org/localization", "Product inspiration", 1540, "A demonstration of how regional perspectives can inform market research."],
  ];
  state.jobs = samples.map(([title, url, collection, words, summary], i) => ({ id: `sample-${i}`, url, collection, mode: i === 1 ? "extract" : "summary", useProxy: i !== 1, status: "completed", createdAt: new Date(Date.now() - i * 86400000).toISOString(), durationMs: 4200 + i * 1700, attempts: 1, result: { title, url, words, content: `${summary} This is illustrative sample content, not a fetched page. Run a real research job to see your own results.`, truncated: false, metadata: { title, description: "Illustrative sample metadata" }, links: [], fetchedAt: new Date().toISOString(), summary: i === 1 ? null : { summary, key_points: ["Collect readable content from a public page.", "Keep the source attached to every insight.", "Export the result for your next workflow."], keywords: ["web research", "knowledge", "automation"], category: "Illustrative sample", estimated_reading_time: "Sample only" } } }));
  setView("overview");
  render();
}

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.view) setView(button.dataset.view);
  if (button.dataset.collection) setView("library", button.dataset.collection);
  if (button.dataset.filter) { state.filter = button.dataset.filter; state.limit = 20; render(); }
  if (button.dataset.job) await openDetail(button.dataset.job);
  if (button.classList.contains("close-dialog")) button.closest("dialog").close();
  if (button.dataset.action) {
    if (state.demo) return toast("Exit the sample workspace to manage real jobs.");
    const action = button.dataset.action;
    if (action === "delete" && !confirm("Delete this job and its saved content?")) return;
    try { await api(`/api/jobs/${state.selected.id}/${action}`, {}); $("#detail-dialog").close(); await refresh(); toast(`Research ${action === "retry" ? "queued for retry" : action === "delete" ? "deleted" : "cancelled"}.`); } catch (e) { toast(e.message); }
  }
  if (button.id === "show-more") { state.limit += 20; render(); }
});
for (const id of ["new-research", "hero-start", "empty-start", "add-collection"]) $(`#${id}`).addEventListener("click", openResearch);
$("#search").addEventListener("input", (e) => { state.search = e.target.value.toLowerCase(); state.limit = 20; render(); });
$("#preview-demo").addEventListener("click", loadDemo);
$("#preview-sample").addEventListener("click", loadDemo);
$("#exit-demo").addEventListener("click", async () => { state.demo = false; state.jobs = []; state.selected = null; state.search = ""; $("#search").value = ""; setView("overview"); await refresh(); });
$("#export-all").addEventListener("click", () => exportJobs("csv"));
$("#export-json").addEventListener("click", () => exportJobs("json", state.selected.id));
$("#export-markdown").addEventListener("click", () => exportJobs("md", state.selected.id));
$("#copy-result").addEventListener("click", async () => { try { await navigator.clipboard.writeText(markdown(state.selected)); toast("Markdown copied."); } catch { toast("Clipboard unavailable. Download Markdown instead."); } });
$("#toggle-queue").addEventListener("click", async () => { if (state.demo) return toast("The sample workspace has no live queue."); try { await api("/api/queue", { paused: !state.paused }); await refresh(); } catch (e) { toast(e.message); } });
$("#research-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const error = $("#form-error"); error.hidden = true;
  const urls = $("#urls").value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!urls.length || urls.length > 25) { error.textContent = "Enter 1 to 25 URLs, one per line."; error.hidden = false; return; }
  $("#submit-research").disabled = true;
  try {
    const result = await api("/api/jobs", { urls, mode: $("#mode").value, collection: $("#collection-input").value, useProxy: $("#use-proxy").checked });
    state.demo = false; state.collection = ""; state.search = ""; $("#search").value = "";
    $("#research-dialog").close(); $("#urls").value = "";
    setView("queue"); await refresh(); toast(`${result.ids.length} research ${result.ids.length === 1 ? "job" : "jobs"} added to the queue.`);
  } catch (e) { error.textContent = e.message; error.hidden = false; }
  finally { $("#submit-research").disabled = false; }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) && !document.querySelector("dialog[open]")) { e.preventDefault(); $("#search").focus(); }
});
render();
await refresh();
setInterval(() => { if (!document.hidden) void refresh(); }, 2500);
