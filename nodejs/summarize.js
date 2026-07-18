import "dotenv/config";

import { fetchHtml } from "./browser.js";
import { extractContent } from "./extractor.js";
import { summarizeWebsite, summaryToMarkdown } from "./summarizer.js";
import { runCli } from "./utils.js";

runCli(async () => {
  const url = process.argv[2];
  if (!url) throw new Error("Usage: npm run summarize -- https://example.com");
  console.log(`Visiting ${url}...`);
  const page = await fetchHtml(url);
  const website = extractContent(page.html);
  console.log("Generating AI summary...\n");
  console.log(summaryToMarkdown(await summarizeWebsite(website.title, website.content)));
});
