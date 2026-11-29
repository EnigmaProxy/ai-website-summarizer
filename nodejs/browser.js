import { chromium } from "playwright";

import { createProxy } from "./proxy.js";

export const DEFAULT_TIMEOUT_MS = 60_000;

export function validateUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid URL: "${value}". Include http:// or https://.`);
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error(`Unsupported URL protocol: "${url.protocol}".`);
  }
  return url.href;
}

export async function createBrowser(options = {}) {
  const proxy = options.proxy === null ? undefined : options.proxy ?? createProxy();
  try {
    return await chromium.launch({ headless: true, ...(proxy ? { proxy } : {}) });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/Executable doesn't exist/i.test(message)) {
      throw new Error(
        "Playwright Chromium is not installed. Run: npx playwright install chromium",
      );
    }
    throw new Error(`Could not start Chromium: ${message.split("\n")[0]}`);
  }
}

export async function fetchHtml(url, { browser, timeout = DEFAULT_TIMEOUT_MS } = {}) {
  const normalizedUrl = validateUrl(url);
  const ownedBrowser = browser ?? (await createBrowser());
  const page = await ownedBrowser.newPage();

  try {
    const response = await page.goto(normalizedUrl, {
      waitUntil: "domcontentloaded",
      timeout,
    });
    if (!response) {
      throw new Error("The browser did not receive an HTTP response.");
    }
    if (response.status() >= 400) {
      throw new Error(`The website returned HTTP ${response.status()}.`);
    }
    return { html: await page.content(), url: page.url() };
  } catch (error) {
    throw friendlyBrowserError(error, normalizedUrl);
  } finally {
    await page.close().catch(() => {});
    if (!browser) await ownedBrowser.close().catch(() => {});
  }
}

function friendlyBrowserError(error, url) {
  const message = error instanceof Error ? error.message : String(error);
  if (/timeout/i.test(message)) return new Error(`Timed out while loading ${url}.`);
  if (/proxy|ERR_TUNNEL|ERR_PROXY/i.test(message)) {
    return new Error(`Proxy connection failed while loading ${url}. Check your proxy settings.`);
  }
  if (/ERR_NAME|ERR_CONNECTION|ERR_INTERNET|net::/i.test(message)) {
    return new Error(`Network error while loading ${url}: ${message.split("\n")[0]}`);
  }
  return new Error(`Could not load ${url}: ${message}`);
}
