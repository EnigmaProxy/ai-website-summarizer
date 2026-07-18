import "dotenv/config";

import fs from "node:fs";

import { createBrowser, fetchHtml, validateUrl } from "./browser.js";
import { extractContent } from "./extractor.js";
import { summarizeWebsite } from "./summarizer.js";
import { runCli, writeOutput } from "./utils.js";

runCli(async () => {
  const filename = process.argv[2];
  if (!filename) throw new Error("Usage: npm run summarize:multiple -- urls.txt");
  if (!fs.existsSync(filename)) throw new Error(`URL file not found: ${filename}`);
  const urls = fs.readFileSync(filename, "utf8").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!urls.length) throw new Error("The URL file is empty.");

  const browser = await createBrowser();
  const results = [];
  try {
    for (const candidate of urls) {
      console.log(`Processing ${candidate}`);
      try {
        const url = validateUrl(candidate);
        const page = await fetchHtml(url, { browser });
        const website = extractContent(page.html);
        results.push({
          url: page.url,
          title: website.title,
          summary: await summarizeWebsite(website.title, website.content),
        });
      } catch (error) {
        results.push({ url: candidate, error: error instanceof Error ? error.message : String(error) });
      }
    }
  } finally {
    await browser.close().catch(() => {});
  }
  console.log(`Saved ${writeOutput("summary.json", results)}`);
});
