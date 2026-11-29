import assert from "node:assert/strict";
import http from "node:http";
import { researchPage } from "../research.js";

const html = `<!doctype html><html lang="en"><head><title>Research fixture</title><meta name="description" content="Browser integration fixture"></head><body><nav>Ignore navigation</nav><main><h1>Research fixture</h1><p id="content">Loading</p><a href="/details">Source details</a></main><script>setTimeout(()=>document.querySelector('#content').textContent='Hydrated research content for extraction.',200)</script></body></html>`;
const fixture = http.createServer((req, res) => {
  if (req.url === "/robots.txt") { res.writeHead(302, { Location: "/robots-rules" }); return res.end(); }
  if (req.url === "/robots-rules") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("User-agent: *\nDisallow: /blocked\n"); }
  if (req.url === "/redirect") { res.writeHead(302, { Location: "/article" }); return res.end(); }
  if (req.url === "/article") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(html); }
  res.writeHead(404); res.end("Not found");
});
await new Promise((resolve) => fixture.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${fixture.address().port}`;
const proxyRequests = [];
const proxy = http.createServer((req, res) => {
  const target = new URL(req.url);
  if (target.origin !== "http://fixture.invalid") { res.writeHead(502); return res.end(); }
  proxyRequests.push(target.pathname);
  const upstream = http.request(base + target.pathname + target.search, { method: req.method, headers: { ...req.headers, host: new URL(base).host } }, (response) => {
    res.writeHead(response.statusCode, response.headers);
    response.pipe(res);
  });
  upstream.on("error", () => { res.writeHead(502); res.end(); });
  req.pipe(upstream);
});
await new Promise((resolve) => proxy.listen(0, "127.0.0.1", resolve));
const validateUrl = async (value) => {
  const url = new URL(value);
  assert.ok([base, "http://fixture.invalid"].includes(url.origin), "Test only permits its fixture origin");
  return url.href;
};
const job = (pathname, mode = "extract") => ({ url: base + pathname, useProxy: false, mode });
const signal = () => new AbortController().signal;
try {
  const direct = await researchPage(job("/redirect"), signal(), { validateUrl });
  assert.equal(direct.title, "Research fixture");
  assert.match(direct.content, /Hydrated research content/);
  assert.doesNotMatch(direct.content, /Ignore navigation/);
  assert.equal(direct.url, base + "/article");
  assert.equal(direct.metadata.description, "Browser integration fixture");
  assert.equal(direct.links[0].url, base + "/details");
  console.log("PASS: real browser extraction, hydration, metadata, links and safe redirects");
  await assert.rejects(researchPage(job("/blocked"), signal(), { validateUrl }), /disallowed by robots/);
  await assert.rejects(researchPage(job("/missing"), signal(), { validateUrl }), /HTTP 404/);
  console.log("PASS: robots disallow and HTTP error paths");
  const summary = { summary: "Fixture summary", key_points: ["Browser rendered the source"], keywords: ["fixture"], category: "Test", estimated_reading_time: "1 minute" };
  const ai = await researchPage(job("/article", "summary"), signal(), { validateUrl, summarize: async (title, content, options) => {
    assert.equal(title, "Research fixture"); assert.match(content, /Hydrated/); assert.ok(options.signal);
    return summary;
  } });
  assert.deepEqual(ai.summary, summary);
  console.log("PASS: browser content reaches the structured summary stage (fixture AI)");
  const proxied = await researchPage({ ...job("/article"), url: "http://fixture.invalid/article", useProxy: true }, signal(), { validateUrl, proxy: { server: `http://127.0.0.1:${proxy.address().port}` } });
  assert.equal(proxied.title, "Research fixture");
  assert.ok(proxyRequests.includes("/article"));
  assert.ok(proxyRequests.includes("/robots.txt"));
  console.log("PASS: proxy-selected browser and robots traffic use the configured proxy");
  const controller = new AbortController(); controller.abort();
  await assert.rejects(researchPage(job("/article"), controller.signal, { validateUrl }));
  console.log("PASS: cancelled jobs do not launch a browser");
  console.log("Browser integration checks passed. No public sites or paid APIs were used.");
} finally {
  proxy.closeAllConnections(); fixture.closeAllConnections();
  await Promise.all([new Promise((resolve) => proxy.close(resolve)), new Promise((resolve) => fixture.close(resolve))]);
}
