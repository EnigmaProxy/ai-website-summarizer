import * as cheerio from "cheerio";

export const MAX_CONTENT_CHARS = 50_000;
const IGNORED_ELEMENTS =
  "script, style, noscript, svg, canvas, iframe, footer, header, aside, nav";

export function normalizeWhitespace(value = "") {
  return value.replace(/\s+/g, " ").trim();
}

export function extractContent(html, maxChars = MAX_CONTENT_CHARS) {
  if (typeof html !== "string" || !html.trim()) {
    throw new Error("The website returned empty or invalid HTML.");
  }

  const $ = cheerio.load(html);
  $(IGNORED_ELEMENTS).remove();
  const fullContent = normalizeWhitespace($("body").text());
  if (!fullContent) throw new Error("No readable content was found on the page.");

  const truncated = fullContent.length > maxChars;
  return {
    title: normalizeWhitespace($("title").text()) || "Untitled page",
    content: truncated ? `${fullContent.slice(0, maxChars).trimEnd()}…` : fullContent,
    truncated,
  };
}
