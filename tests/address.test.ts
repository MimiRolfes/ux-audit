import assert from "node:assert/strict";
import { networkInterfaces } from "node:os";
import { test } from "node:test";
import { isPublicIp, parseTargetUrl } from "../lib/address.ts";

test("öffentliche IPs sind erlaubt", () => {
  for (const ip of ["93.184.215.14", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"]) {
    assert.equal(isPublicIp(ip), true, ip);
  }
});

test("interne und reservierte IPs sind gesperrt", () => {
  for (const ip of [
    "0.0.0.0", "10.0.0.1", "100.64.0.1", "127.0.0.1", "127.8.8.8", "169.254.169.254",
    "172.16.0.1", "172.31.255.255", "192.168.178.1", "224.0.0.1", "255.255.255.255",
    "::", "::1", "::ffff:127.0.0.1", "::ffff:7f00:1", "64:ff9b::7f00:1", "fc00::1", "fe80::1",
    "ff02::1", "2002:7f00:1::", "2001:db8::1", "kein-ip", "",
  ]) {
    assert.equal(isPublicIp(ip), false, ip);
  }
});

test("die eigenen Adressen dieses Rechners sind gesperrt", () => {
  for (const { address } of Object.values(networkInterfaces()).flatMap((list) => list ?? [])) {
    assert.equal(isPublicIp(address), false, address);
  }
});

test("normale URLs werden angenommen", () => {
  assert.equal(parseTargetUrl(" https://example.com/a?b=1 ").href, "https://example.com/a?b=1");
  assert.equal(parseTargetUrl("http://example.com:443/").port, "443");
});

test("gefährliche URLs werden abgelehnt", () => {
  for (const url of [
    "", "example.com", "file:///etc/passwd", "ftp://example.com", "javascript:alert(1)", "data:text/html,x",
    "http://user:pass@example.com", "http://example.com:22", "http://127.0.0.1", "http://[::1]/",
    // andere Schreibweisen von 127.0.0.1
    "http://2130706433/", "http://0x7f.1/", "http://0177.0.0.1/", "http://127.1/", "http://[::ffff:127.0.0.1]/",
  ]) {
    assert.throws(() => parseTargetUrl(url), { name: "BlockedAddressError" }, url);
  }
});
