const DEFAULT_PROXY_SERVER = "http://resi.enigmaproxy.net:12321";

export function createProxy({
  server = process.env.PROXY_SERVER || DEFAULT_PROXY_SERVER,
  username = process.env.PROXY_USERNAME,
  password = process.env.PROXY_PASSWORD,
} = {}) {
  if (!username && !password) {
    return undefined;
  }

  if (!username || !password) {
    throw new Error(
      "Proxy configuration is incomplete. Set both PROXY_USERNAME and PROXY_PASSWORD, or leave both unset to connect directly.",
    );
  }

  return { server, username, password };
}
