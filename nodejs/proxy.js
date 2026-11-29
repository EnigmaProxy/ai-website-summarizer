import { fileURLToPath } from "node:url";
import { ProxySettings, DEFAULT_PROXY_SERVER } from "./proxy-settings.js";

export function createProxy(options) {
  if (options === undefined) return new ProxySettings({ directory: fileURLToPath(new URL("./data/", import.meta.url)) }).get() ?? undefined;
  const { server = DEFAULT_PROXY_SERVER, username, password } = options;
  if (!username && !password) {
    return undefined;
  }

  if (!username || !password) {
    throw new Error(
      "Proxy configuration is incomplete. Provide both username and password, or save a connection in the dashboard.",
    );
  }

  return { server, username, password };
}
