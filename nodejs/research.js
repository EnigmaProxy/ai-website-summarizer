import { robotsParser } from "./robots.js";
import { createBrowser } from "./browser.js";
import { validatePublicUrl } from "./network.js";
import { extractContent } from "./extractor.js";
import { extractMetadata } from "./metadata.js";
import { extractLinks } from "./links.js";
import { summarizeWebsite } from "./summarizer.js";

export const USER_AGENT = "EnigmaResearch/1.0";

export async function researchPage(job, signal, { proxy = null, validateUrl = validatePublicUrl, summarize = summarizeWebsite } = {}) {
  signal.throwIfAborted();
  if (job.useProxy && !proxy) {
    throw new Error("Proxy configuration is incomplete. Configure both credentials before retrying.");
  }
  await validateUrl(job.url);
  const browser = await createBrowser({ proxy: job.useProxy ? proxy : null });
  const abort = () => { void browser.close().catch(() => {}); };
  signal.addEventListener("abort", abort, { once: true });
  if (signal.aborted) abort();
  try {
    const context = await browser.newContext({ userAgent: USER_AGENT, serviceWorkers: "block", acceptDownloads: false });
    const checked = new Map();
    let navigationFailure;
    await context.route("**/*", async (route) => {
      try {
        const request = route.request();
        if (["image", "media", "font"].includes(request.resourceType())) return await route.abort();
        const target = new URL(request.url());
        if (!checked.has(target.origin)) checked.set(target.origin, validateUrl(target.origin));
        await checked.get(target.origin);
        if (request.isNavigationRequest()) {
          await validateUrl(target.href);
          const robots = await policy(target.origin);
          if (robots.isAllowed(target.href, USER_AGENT) === false) throw new Error("This page is disallowed by robots.txt.");
        }
        await route.continue();
      } catch (error) {
        if (route.request().isNavigationRequest() && route.request().frame().parentFrame() === null) navigationFailure = error;
        await route.abort().catch(() => {});
      }
    });
    if (context.routeWebSocket) await context.routeWebSocket(/.*/, (socket) => socket.close());
    const policies = new Map();
    async function policy(origin) {
      if (!policies.has(origin)) policies.set(origin, (async () => {
        const robotsUrl = `${origin}/robots.txt`;
        let current = robotsUrl;
        for (let redirects = 0; redirects <= 3; redirects++) {
          await validateUrl(current);
          const response = await context.request.get(current, { timeout: 15_000, maxRedirects: 0 });
          try {
            if ([301, 302, 303, 307, 308].includes(response.status())) {
              const location = response.headers().location;
              if (!location || redirects === 3) throw new Error("Could not verify robots.txt redirects.");
              current = new URL(location, current).href;
              continue;
            }
            if ([404, 410].includes(response.status())) return robotsParser(robotsUrl, "");
            if (!response.ok()) throw new Error("Could not verify robots.txt. Try another source.");
            const text = await response.text();
            if (text.length > 512_000) throw new Error("robots.txt is too large.");
            return robotsParser(robotsUrl, text);
          } finally { await response.dispose(); }
        }
      })());
      return policies.get(origin);
    }
    const robots = await policy(new URL(job.url).origin);
    if (robots.isAllowed(job.url, USER_AGENT) === false) throw new Error("This page is disallowed by robots.txt.");
    const delay = robots.getCrawlDelay(USER_AGENT);
    if (delay > 10) throw new Error("Source requires a crawl delay above 10 seconds. Use the CLI with your own scheduling.");
    if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay * 1000));
    const page = await context.newPage();
    let response;
    try { response = await page.goto(job.url, { waitUntil: "domcontentloaded", timeout: 45_000 }); }
    catch (error) { throw navigationFailure || error; }
    if (!response || response.status() >= 400) throw new Error(`Source returned HTTP ${response?.status() ?? "no response"}.`);
    // A bounded hydration window for client-rendered pages; no unbounded network-idle wait.
    await page.waitForTimeout(1000);
    const html = await page.content();
    if (html.length > 5_000_000) throw new Error("Page exceeds the 5 MB HTML limit.");
    const url = await validateUrl(page.url());
    const extracted = extractContent(html);
    const metadata = extractMetadata(html, url);
    const links = extractLinks(html, url).slice(0, 500);
    const summary = job.mode === "summary" ? await summarize(extracted.title, extracted.content, { signal }) : null;
    return { ...extracted, url, metadata, links, summary, words: extracted.content.split(/\s+/).length, fetchedAt: new Date().toISOString() };
  } finally {
    signal.removeEventListener("abort", abort);
    await browser.close().catch(() => {});
  }
}
