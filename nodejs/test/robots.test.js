import test from "node:test";
import assert from "node:assert/strict";
import { robotsParser } from "../robots.js";

test("robots groups, longest matches, query strings and terminal wildcards", () => {
  const policy = robotsParser("https://example.com/robots.txt", `
User-agent: *
Disallow: /private
Allow: /private/public
Disallow: /*?secret=*
Disallow: /archive/*.pdf$
Crawl-delay: 2
User-agent: OtherBot
Disallow: /
`);
  assert.equal(policy.isAllowed("https://example.com/private", "EnigmaResearch/1.0"), false);
  assert.equal(policy.isAllowed("https://example.com/private/public", "EnigmaResearch/1.0"), true);
  assert.equal(policy.isAllowed("https://example.com/a?secret=123", "EnigmaResearch/1.0"), false);
  assert.equal(policy.isAllowed("https://example.com/archive/a.pdf", "EnigmaResearch/1.0"), false);
  assert.equal(policy.isAllowed("https://example.com/archive/a.pdf.html", "EnigmaResearch/1.0"), true);
  assert.equal(policy.getCrawlDelay("EnigmaResearch/1.0"), 2);
});

test("specific user agent groups merge, allow wins ties, and percent encoding normalizes", () => {
  const policy = robotsParser("https://example.com/robots.txt", `User-agent: *
Disallow: /
User-agent: EnigmaResearch
Disallow: /%7Eprivate
Disallow: /equal
User-agent: EnigmaResearch
Allow: /equal
Disallow: /caf%C3%A9
`);
  assert.equal(policy.isAllowed("https://example.com/ok", "EnigmaResearch/1.0"), true);
  assert.equal(policy.isAllowed("https://example.com/~private", "EnigmaResearch/1.0"), false);
  assert.equal(policy.isAllowed("https://example.com/equal", "EnigmaResearch/1.0"), true);
  assert.equal(policy.isAllowed("https://example.com/café", "EnigmaResearch/1.0"), false);
});
