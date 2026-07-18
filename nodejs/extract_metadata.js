import "dotenv/config";

import { fetchHtml } from "./browser.js";
import { extractMetadata } from "./metadata.js";
import { runCli, writeOutput } from "./utils.js";

runCli(async () => {
  const url = process.argv[2];
  if (!url) throw new Error("Usage: npm run metadata -- https://example.com");
  const page = await fetchHtml(url);
  const metadata = extractMetadata(page.html, page.url);
  console.log(JSON.stringify(metadata, null, 2));
  console.log(`Saved ${writeOutput("metadata.json", metadata)}`);
});
