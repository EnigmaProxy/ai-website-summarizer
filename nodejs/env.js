import path from "node:path";
import { fileURLToPath } from "node:url";

// Explicit process variables win, then nodejs/.env, then the repository .env.
// Resolve from the module location so startup works from any directory.
export function loadEnvironment(directory = path.dirname(fileURLToPath(import.meta.url))) {
  for (const filename of [path.join(directory, ".env"), path.join(directory, "..", ".env")]) {
    try { process.loadEnvFile(filename); }
    catch (error) {
      if (error.code !== "ENOENT") throw new Error("Could not read an .env file. Check its permissions and format.");
    }
  }
}

loadEnvironment();
