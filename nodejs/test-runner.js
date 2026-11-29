import { readdirSync } from "node:fs";
import test from "node:test";

// Single-process execution also works in environments that restrict spawning
// isolated Node test workers. Browser integration tests are a separate command.
for (const name of readdirSync(new URL("./test/", import.meta.url)).filter((name) => name.endsWith(".test.js")).sort()) {
  try { await import(new URL(`./test/${name}`, import.meta.url)); }
  catch {
    test(`load ${name}`, () => { throw new Error(`Could not load ${name}. Run npm run setup, then npm test again.`); });
  }
}
