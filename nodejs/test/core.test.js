import assert from "node:assert/strict";
import test from "node:test";

import { validateUrl } from "../browser.js";
import { extractContent } from "../extractor.js";
import { extractLinks } from "../links.js";
import { extractMetadata } from "../metadata.js";
import { createProxy } from "../proxy.js";
import { summarizeWebsite, summaryToMarkdown } from "../summarizer.js";

const html = `<!doctype html><html lang="en"><head><title> Test  Page </title>
  <meta name="description" content="A test page"><meta property="og:image" content="/cover.png">
  <link rel="canonical" href="/article"></head><body><header>Menu</header>
  <main>Hello   world<script>bad()</script><a href="/about"> About us </a></main></body></html>`;

test("extracts cleaned and truncated content", () => {
  const result = extractContent(html, 11);
  assert.equal(result.title, "Test Page");
  assert.equal(result.content, "Hello world…");
  assert.equal(result.truncated, true);
});

test("extracts absolute metadata and links", () => {
  const metadata = extractMetadata(html, "https://example.com/page");
  assert.equal(metadata.canonical, "https://example.com/article");
  assert.equal(metadata.open_graph.image, "https://example.com/cover.png");
  assert.deepEqual(extractLinks(html, "https://example.com/page"), [
    { text: "About us", url: "https://example.com/about" },
  ]);
});

test("validates URLs and optional proxy configuration", () => {
  assert.equal(validateUrl("https://example.com"), "https://example.com/");
  assert.throws(() => validateUrl("example.com"), /Invalid URL/);
  assert.equal(createProxy({ username: "", password: "" }), undefined);
  assert.throws(() => createProxy({ username: "user", password: "" }), /incomplete/);
});

test("requests and renders a structured summary", async () => {
  let request;
  const client = {
    responses: {
      create: async (value) => {
        request = value;
        return { output_text: JSON.stringify({
          summary: "Short summary.", key_points: ["One point"],
          keywords: ["test"], category: "Reference",
          estimated_reading_time: "1 minute",
        }) };
      },
    },
  };
  const summary = await summarizeWebsite("Title", "Content", { client, apiKey: "test" });
  assert.equal(request.text.format.type, "json_schema");
  assert.match(summaryToMarkdown(summary), /## Key points\n\n- One point/);
});
