import "./env.js";
import { inspectRuntime } from "./runtime.js";

const runtime = await inspectRuntime();
console.log("EnigmaProxy runtime check");
console.log(runtime.message);
console.log(`OpenAI API key: ${process.env.OPENAI_API_KEY?.trim() ? "configured (not authenticated)" : "not configured (extraction still works)"}`);
console.log(`Model: ${process.env.OPENAI_MODEL || "gpt-6.2-sol"}`);
if (runtime.ready) {
  let browser;
  try {
    const { chromium } = await import("playwright");
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage();
    await page.setContent("<main><h1>Runtime check</h1><p>Chromium is working.</p></main>");
    if (await page.locator("h1").textContent() !== "Runtime check") throw new Error();
    console.log("Chromium launch and rendering: OK");
  } catch (error) {
    console.error(/spawn.*(?:EPERM|EACCES)/i.test(error.message) ? "Browser launch is blocked by process permissions. Run the app and checks from your normal terminal." : "Chromium launch failed. Run npm run setup. On Linux, install Playwright system dependencies.");
    process.exitCode = 1;
  } finally { await browser?.close(); }
} else process.exitCode = 1;
