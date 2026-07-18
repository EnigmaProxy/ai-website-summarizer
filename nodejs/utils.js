import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const OUTPUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "output");

export function writeOutput(filename, value) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const destination = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(destination, typeof value === "string" ? value : `${JSON.stringify(value, null, 2)}\n`, "utf8");
  return destination;
}

export async function runCli(main) {
  try { await main(); } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
