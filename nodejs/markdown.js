import "dotenv/config";

import { fetchHtml } from "./browser.js";
import { extractContent } from "./extractor.js";
import { summarizeWebsite, summaryToMarkdown } from "./summarizer.js";
import { runCli, writeOutput } from "./utils.js";

runCli(async () => {
  const url = process.argv[2];
  if (!url) throw new Error("Usage: npm run markdown -- https://example.com");
  const page = await fetchHtml(url);
  const website = extractContent(page.html);
  const summary = await summarizeWebsite(website.title, website.content);
  const markdown = `# ${website.title}\n\n**URL:** ${page.url}\n\n${summaryToMarkdown(summary)}\n`;
  console.log(`Saved ${writeOutput("summary.md", markdown)}`);
});
