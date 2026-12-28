import assert from "node:assert/strict";
import { createSocket } from "node:dgram";
import { once } from "node:events";
import { createServer, type RequestListener } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import { chromium, type Browser } from "playwright";
import { launchGuardedBrowser } from "../lib/browser.ts";
import { startGuardProxy, type GuardProxy } from "../lib/proxy.ts";

const PUBLIC_IP = "93.184.215.14";

// Die "öffentliche" Testseite läuft lokal. Nur die Verbindung wird umgebogen, die IP-Prüfung bleibt echt.
const lookups: string[] = [];
const dialed: string[] = [];
let dns: Record<string, string[]> = {};
let page_: RequestListener = () => {};
let canaryHits = 0;

const site = createServer((req, res) => page_(req, res));
const canary = createServer((_req, res) => {
  canaryHits++;
  res.end("intern");
});
let proxy: GuardProxy;
let browser: Browser;
let canaryUrl: string;

const portOf = (server: { address(): unknown }) => (server.address() as AddressInfo).port;

before(async () => {
  for (const server of [site, canary]) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  }
  canaryUrl = `http://127.0.0.1:${portOf(canary)}/`;
  proxy = await startGuardProxy({
    lookup: async (host) => {
      lookups.push(host);
      return dns[host] ?? [host];
    },
    dial: (ip) => {
      dialed.push(ip);
      return connect(portOf(site), "127.0.0.1");
    },
  });
  browser = await launchGuardedBrowser(proxy);
});

after(async () => {
  await browser?.close();
  await proxy?.close();
  site.close();
  canary.close();
});

beforeEach(() => {
  lookups.length = dialed.length = canaryHits = 0;
  dns = { "public.test": [PUBLIC_IP], "intern.test": ["10.0.0.5"] };
  page_ = (_req, res) => res.setHeader("content-type", "text/html").end("<h1>Hallo</h1>");
});

async function visit(url: string) {
  const page = await browser.newPage();
  try {
    const response = await page.goto(url, { waitUntil: "networkidle" }).catch(() => null);
    return { status: response?.status() ?? null, text: await page.textContent("body").catch(() => null) };
  } finally {
    await page.close();
  }
}

test("öffentliche Seite wird geladen", async () => {
  const result = await visit("http://public.test/");
  assert.deepEqual(result, { status: 200, text: "Hallo" });
  assert.deepEqual([...new Set(dialed)], [PUBLIC_IP]);
});

test("Name, der auf eine interne IP zeigt, wird blockiert", async () => {
  assert.equal((await visit("http://intern.test/")).status, 403);
  assert.equal((await visit("https://intern.test/")).status, null);
  assert.deepEqual(dialed, []);
});

test("Weiterleitungen auf interne Adressen werden blockiert", async () => {
  for (const target of ["http://127.0.0.1/", "http://169.254.169.254/latest/meta-data/", "http://[::1]/", "http://intern.test/", canaryUrl]) {
    dialed.length = 0;
    page_ = (_req, res) => res.writeHead(302, { location: target }).end();
    assert.equal((await visit("http://public.test/")).status, 403, target);
    assert.deepEqual([...new Set(dialed)], [PUBLIC_IP], target);
  }
  assert.equal(canaryHits, 0);
});

test("nachgeladene interne Dateien werden blockiert", async () => {
  page_ = (_req, res) =>
    res.setHeader("content-type", "text/html").end(
      `<img src="http://intern.test/a.png"><img src="${canaryUrl}"><iframe src="${canaryUrl}"></iframe>`,
    );
  assert.equal((await visit("http://public.test/")).status, 200);
  assert.ok(lookups.includes("intern.test"));
  assert.deepEqual([...new Set(dialed)], [PUBLIC_IP]);
  assert.equal(canaryHits, 0);
});

test("DNS-Rebinding: verbunden wird nur mit der geprüften IP", async () => {
  let calls = 0;
  const ips: string[] = [];
  const rebinding = await startGuardProxy({
    lookup: async () => (++calls === 1 ? [PUBLIC_IP] : ["127.0.0.1"]),
    dial: (ip) => {
      ips.push(ip);
      return connect(portOf(site), "127.0.0.1");
    },
  });
  const ask = async () => {
    const socket = connect(Number(new URL(rebinding.url).port), "127.0.0.1");
    socket.write("GET http://rebind.test/ HTTP/1.1\r\nHost: rebind.test\r\nConnection: close\r\n\r\n");
    return String((await once(socket, "data"))[0]).split("\r\n")[0];
  };
  try {
    assert.match(await ask(), / 200 /);
    assert.match(await ask(), / 403 /);
    assert.deepEqual(ips, [PUBLIC_IP]);
  } finally {
    await rebinding.close();
  }
});

test("gemischte DNS-Antwort: nur die öffentliche IP wird benutzt", async () => {
  dns["public.test"] = ["127.0.0.1", PUBLIC_IP];
  assert.equal((await visit("http://public.test/")).status, 200);
  assert.deepEqual([...new Set(dialed)], [PUBLIC_IP]);
});

test("WebRTC schickt kein UDP am Proxy vorbei", async () => {
  const udp = createSocket("udp4");
  let packets = 0;
  udp.on("message", () => packets++);
  udp.bind(0, "127.0.0.1");
  await once(udp, "listening");
  const probe = async (target: Browser, url: string) => {
    packets = 0;
    const page = await target.newPage();
    await page.goto(url);
    await page.evaluate(async (port) => {
      const pc = new RTCPeerConnection({ iceServers: [{ urls: `stun:127.0.0.1:${port}` }] });
      pc.createDataChannel("x");
      await pc.setLocalDescription(await pc.createOffer());
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }, udp.address().port);
    await page.close();
    return packets;
  };
  const open = await chromium.launch();
  try {
    assert.ok((await probe(open, canaryUrl)) > 0, "Gegenprobe: ohne Schutz muss UDP ankommen");
    assert.equal(await probe(browser, "http://public.test/"), 0);
  } finally {
    await open.close();
    udp.close();
  }
});
