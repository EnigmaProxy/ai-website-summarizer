import * as cheerio from "cheerio";

import { normalizeWhitespace } from "./extractor.js";

export function extractLinks(html, pageUrl) {
  const $ = cheerio.load(html);
  const seen = new Set();
  const links = [];
  $("a[href]").each((_, element) => {
    try {
      const url = new URL($(element).attr("href"), pageUrl);
      if (!["http:", "https:"].includes(url.protocol) || seen.has(url.href)) return;
      seen.add(url.href);
      links.push({ text: normalizeWhitespace($(element).text()), url: url.href });
    } catch { /* Ignore malformed links. */ }
  });
  return links;
}
