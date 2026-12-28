import { BlockList, isIP } from "node:net";
import { networkInterfaces } from "node:os";

export const ALLOWED_PORTS = [80, 443];

export class BlockedAddressError extends Error {
  override name = "BlockedAddressError";
}

// Reservierte Bereiche laut IANA "Special-Purpose Address Registry".
const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // Link-Local, auch Cloud-Metadaten (169.254.169.254)
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16], // 6to4 kann interne IPv4-Adressen enthalten
  ["3fff::", 20],
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

// Bei IPv6 ist nur 2000::/3 öffentlich. ::1, fe80::, fc00:: und ::ffff:127.0.0.1 liegen außerhalb.
const publicIpv6 = new BlockList();
publicIpv6.addSubnet("2000::", 3, "ipv6");

/** Geräte im Heimnetz haben oft öffentliche IPv6-Adressen, deshalb ist das eigene Netz auch gesperrt. */
function isOwnNetwork(ip: string, family: "ipv4" | "ipv6"): boolean {
  const own = new BlockList();
  for (const address of Object.values(networkInterfaces()).flatMap((list) => list ?? [])) {
    if (address.family === "IPv4") own.addAddress(address.address, "ipv4");
    // ::1/64 würde sonst über ::ffff:0:0/96 jede IPv4-Adresse treffen.
    else if (publicIpv6.check(address.address, "ipv6")) own.addSubnet(address.address, 64, "ipv6");
  }
  return own.check(ip, family);
}

export function isPublicIp(ip: string): boolean {
  const version = isIP(ip);
  if (version === 0) return false;
  const family = version === 4 ? "ipv4" : "ipv6";
  if (family === "ipv6" && !publicIpv6.check(ip, family)) return false;
  return !blocked.check(ip, family) && !isOwnNetwork(ip, family);
}

export function stripBrackets(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "");
}

/**
 * Prüft die eingegebene URL, bevor ein Browser startet.
 * Das ersetzt den Proxy nicht: Namen werden erst dort aufgelöst und geprüft.
 */
export function parseTargetUrl(input: string): URL {
  const url = URL.parse(input.trim());
  if (!url) throw new BlockedAddressError("Das ist keine gültige URL.");
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new BlockedAddressError("Nur http- und https-Adressen sind erlaubt.");
  }
  if (url.username || url.password) {
    throw new BlockedAddressError("URLs mit Zugangsdaten sind nicht erlaubt.");
  }
  if (url.port && !ALLOWED_PORTS.includes(Number(url.port))) {
    throw new BlockedAddressError("Nur die Ports 80 und 443 sind erlaubt.");
  }
  const host = stripBrackets(url.hostname);
  if (isIP(host) && !isPublicIp(host)) {
    throw new BlockedAddressError("Interne Adressen sind nicht erlaubt.");
  }
  return url;
}
