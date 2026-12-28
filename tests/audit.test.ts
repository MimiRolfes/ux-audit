import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { audit } from "../lib/audit.ts";

const html = (body: string) =>
  `<!doctype html><html lang="de"><head><title>Testseite</title><meta name="viewport" content="width=device-width"></head><body><main><h1>Test</h1>${body}</main></body></html>`;

const pages: Record<string, { status?: number; type?: string; location?: string; body?: string }> = {
  "/gut": { body: html("<p>Alles in Ordnung.</p>") },
  "/fehler": {
    body: html(`
      <style>@media (min-width: 600px) { .nur-handy { display: none } }</style>
      <p id="blass" style="color:#bbb;background:#fff">Kaum lesbar</p>
      <div class="nur-handy"><img id="bild" src="/x.png"></div>`),
  },
  "/bild": { body: html(`<p style="background:url(/x.png);color:#777">Text auf Bild</p>`) },
  "/lang": { body: html(`<div style="height:50000px">lang</div>`) },
  "/pdf": { type: "application/pdf", body: "%PDF" },
  "/verboten": { status: 403, body: html("nein") },
  "/intern": { status: 302, location: "http://169.254.169.254/" },
};

const site = createServer((req, res) => {
  const page = pages[req.url ?? ""] ?? { status: 404 };
  res.writeHead(page.status ?? 200, {
    "content-type": page.type ?? "text/html; charset=utf-8",
    ...(page.location && { location: page.location }),
  });
  res.end(page.body);
});

const check = (path: string) =>
  audit(`http://public.test${path}`, {
    lookup: async (host) => (host === "public.test" ? ["93.184.215.14"] : [host]),
    dial: () => connect((site.address() as AddressInfo).port, "127.0.0.1"),
  });

before(async () => {
  site.listen(0, "127.0.0.1");
  await once(site, "listening");
});
after(() => site.close());

test("saubere Seite: keine Fehler, zwei Screenshots", async () => {
  const report = await check("/gut");
  assert.equal(report.title, "Testseite");
  assert.deepEqual(report.findings, []);
  for (const image of Object.values(report.screenshots)) assert.match(image, /^data:image\/jpeg;base64,\/9j\//);
});

test("Fehler werden mit Stelle, Schweregrad, Verbesserung und Ansicht gemeldet", async () => {
  const { findings } = await check("/fehler");
  const contrast = findings.find((finding) => finding.id === "axe-fehler-color-contrast");
  assert.equal(contrast?.source, "axe");
  assert.equal(contrast?.severity, "hoch");
  assert.equal(contrast?.locations.length, 1);
  assert.equal(contrast?.locations[0]?.selector, "#blass");
  assert.deepEqual(contrast?.locations[0]?.viewports, ["Handy", "Desktop"]);
  assert.match(contrast?.locations[0]?.fix ?? "", /unzureichenden Kontrast von 1\.\d+/);

  const image = findings.find((finding) => finding.id === "axe-fehler-image-alt");
  assert.equal(image?.severity, "kritisch");
  assert.deepEqual(image?.locations[0]?.viewports, ["Handy"]);
});

test("unsichere axe-Ergebnisse sind als manuell zu prüfen markiert", async () => {
  const { findings } = await check("/bild");
  assert.deepEqual(findings.map(({ id, needsReview }) => ({ id, needsReview })), [
    { id: "axe-pruefen-color-contrast", needsReview: true },
  ]);
});

test("sehr lange Seiten werden im Screenshot gekürzt", async () => {
  const { screenshots } = await check("/lang");
  assert.ok(screenshots.Desktop.length < 2_000_000);
});

test("unbrauchbare Ziele geben verständliche Fehler", async () => {
  await Promise.all([
    assert.rejects(check("/verboten"), /Fehler 403/),
    assert.rejects(check("/fehlt"), /Fehler 404/),
    assert.rejects(check("/pdf"), { name: "AuditError" }),
    assert.rejects(check("/intern"), { name: "BlockedAddressError" }),
  ]);
});
