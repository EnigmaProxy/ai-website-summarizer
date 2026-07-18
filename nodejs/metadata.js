import * as cheerio from "cheerio";

import { normalizeWhitespace } from "./extractor.js";

export function extractMetadata(html, pageUrl) {
  const $ = cheerio.load(html);
  const meta = (name) =>
    normalizeWhitespace(
      $(`meta[name="${name}"], meta[property="${name}"]`).first().attr("content") || "",
    );
  const absolute = (value) => {
    if (!value) return "";
    try { return new URL(value, pageUrl).href; } catch { return value; }
  };

  return {
    url: pageUrl,
    title: normalizeWhitespace($("title").text()),
    description: meta("description"),
    keywords: meta("keywords"),
    author: meta("author"),
    language: $("html").attr("lang") || "",
    canonical: absolute($("link[rel='canonical']").attr("href")),
    favicon: absolute($("link[rel~='icon']").first().attr("href")),
    open_graph: {
      title: meta("og:title"), description: meta("og:description"),
      image: absolute(meta("og:image")), type: meta("og:type"), url: absolute(meta("og:url")),
    },
    twitter: {
      card: meta("twitter:card"), title: meta("twitter:title"),
      description: meta("twitter:description"), image: absolute(meta("twitter:image")),
    },
  };
}
