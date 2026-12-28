import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { audit } from "../lib/audit.ts";
import type { Ask, Material } from "../lib/ki.ts";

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
  "/ki": {
    body: html(`<p>Hallo <a href="#x">Hier klicken</a> bitte</p><p style="display:none">Versteckt</p>
      <input aria-label="Suche" placeholder="Suchwort"><p>&lt;b&gt;kein HTML&lt;/b&gt;</p>`),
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

const check = (path: string, ask: Ask = async () => ({ mode: "test", answer: { hinweise: [] } })) =>
  audit(`http://public.test${path}`, {
    proxy: {
      lookup: async (host) => (host === "public.test" ? ["93.184.215.14"] : [host]),
      dial: () => connect((site.address() as AddressInfo).port, "127.0.0.1"),
    },
    ask,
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
  const box = contrast?.locations[0]?.boxes.Desktop;
  assert.ok(box && box.x >= 0 && box.x + box.width <= 100 && box.y > 0 && box.y + box.height <= 100);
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

test("die KI bekommt sichtbaren Text und Bilder, ihre Hinweise stehen im Bericht", async () => {
  let material: Material | undefined;
  const report = await check("/ki", async (input) => {
    material = input;
    const hinweis = { kategorie: "Call-to-Action", problem: "Unklar", zitat: "Hier klicken", schweregrad: "mittel", verbesserung: "Ziel nennen" };
    return { mode: "test", answer: { hinweise: [hinweis, { ...hinweis, zitat: "Versteckt" }] } };
  });
  assert.deepEqual(material?.lines.Desktop.map(({ tag, text }) => ({ tag, text })), [
    { tag: "h1", text: "Test" },
    { tag: "p", text: "Hallo" },
    { tag: "a", text: "Hier klicken" },
    { tag: "p", text: "bitte" },
    { tag: "input", text: "Suchwort" },
    { tag: "p", text: "<b>kein HTML</b>" },
  ]);
  assert.match(material?.firstScreens.Handy ?? "", /^\/9j\//);
  assert.deepEqual(report.findings.map((finding) => finding.source), ["KI"]);
  assert.deepEqual(report.ki, { mode: "test", dropped: 1 });
});
