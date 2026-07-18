import "dotenv/config";

import { fetchHtml } from "./browser.js";
import { extractLinks } from "./links.js";
import { runCli, writeOutput } from "./utils.js";

runCli(async () => {
  const url = process.argv[2];
  if (!url) throw new Error("Usage: npm run links -- https://example.com");
  const page = await fetchHtml(url);
  const links = extractLinks(page.html, page.url);
  console.log(JSON.stringify(links, null, 2));
  console.log(`Saved ${writeOutput("links.json", links)}`);
});
