import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export function isPublicAddress(address) {
  if (isIP(address) === 4) {
    const [a, b, c] = address.split(".").map(Number);
    return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 0 || b === 168 || (b === 88 && c === 99))) ||
      (a === 198 && ([18, 19].includes(b) || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113));
  }
  // Only globally routable IPv6 unicast. Excludes mapped IPv4 and local ranges.
  if (isIP(address) !== 6) return false;
  const [first, second = "0"] = address.toLowerCase().split(":");
  const prefix = parseInt(first, 16);
  const subnet = parseInt(second || "0", 16);
  return prefix >= 0x2000 && prefix <= 0x3fff &&
    !(prefix === 0x2001 && (subnet < 0x200 || subnet === 0xdb8)) &&
    prefix !== 0x2002 && !(prefix === 0x3fff && subnet < 0x1000);
}

export async function validatePublicUrl(value, resolver = lookup) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Enter a complete http:// or https:// URL."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Only HTTP(S) URLs without embedded credentials are allowed.");
  }
  if (url.port && !["80", "443"].includes(url.port)) throw new Error("Use standard HTTP(S) ports.");
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(hostname) ? [{ address: hostname }] : await resolver(hostname, { all: true });
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error("Local, private, and reserved network addresses are not allowed.");
  }
  url.hash = "";
  return url.href;
}
