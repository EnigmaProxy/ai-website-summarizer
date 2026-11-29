import fs from "node:fs";
import path from "node:path";

export const DEFAULT_PROXY_SERVER = "http://resi.enigmaproxy.net:12321";

export class ProxySettings {
  constructor({ directory } = {}) {
    this.filename = directory ? path.join(directory, "proxy.json") : null;
    this.value = null;
    if (this.filename && fs.existsSync(this.filename)) {
      this.value = this.validate(JSON.parse(fs.readFileSync(this.filename, "utf8")));
    }
  }
  validate(input) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Enter proxy connection settings.");
    const { server, username = "", password = "" } = input;
    if ([server, username, password].some((v) => typeof v !== "string" || v.length > 2048)) throw new Error("Proxy fields must be text up to 2,048 characters.");
    let url;
    try { url = new URL(server.trim()); } catch { throw new Error("Enter a proxy server URL, including http:// or socks5:// and its port."); }
    if (!["http:", "https:", "socks5:"].includes(url.protocol) || !url.hostname || url.username || url.password || url.search || url.hash || url.pathname !== "/" && url.pathname !== "") {
      throw new Error("Use an HTTP(S) or SOCKS5 proxy endpoint without a path or embedded credentials.");
    }
    if (Boolean(username.trim()) !== Boolean(password)) throw new Error("Enter both a proxy username and password, or leave both empty for an unauthenticated proxy.");
    if (url.protocol === "socks5:" && username) throw new Error("Authenticated SOCKS5 is not supported by this browser. Use your HTTP proxy endpoint.");
    return { server: url.origin === "null" ? `${url.protocol}//${url.host}` : url.origin, username: username.trim(), password };
  }
  get() { return this.value ? { ...this.value } : null; }
  public() { return { server: this.value?.server || DEFAULT_PROXY_SERVER, username: this.value?.username || "", hasPassword: Boolean(this.value?.password), configured: Boolean(this.value) }; }
  update(input) {
    if (input.clear === true) return this.persist(null);
    if (input.username !== undefined && typeof input.username !== "string") throw new Error("Username must be text.");
    if (input.password !== undefined && typeof input.password !== "string") throw new Error("Password must be text.");
    const password = input.password || (input.username?.trim() ? this.value?.password || "" : "");
    return this.persist(this.validate({ ...input, password }));
  }
  persist(value) {
    if (this.filename) {
      fs.mkdirSync(path.dirname(this.filename), { recursive: true });
      if (value) {
        fs.writeFileSync(`${this.filename}.tmp`, JSON.stringify(value), { mode: 0o600 });
        fs.renameSync(`${this.filename}.tmp`, this.filename);
      } else fs.rmSync(this.filename, { force: true });
    }
    this.value = value;
    return this.public();
  }
}
