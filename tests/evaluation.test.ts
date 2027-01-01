import assert from "node:assert/strict";
import { test } from "node:test";
import { checkChange, claims, EMPTY_RATING, Rating, score, SITES } from "../lib/evaluation.ts";
import type { Finding } from "../lib/report.ts";

const finding = (id: string, source: "axe" | "KI", needsReview = false): Finding => ({
  id, source, needsReview, problem: "", severity: "hoch", locations: [],
});
const done: Rating = {
  probleme: [
    { id: "p1", text: "Kontrast", art: "messbar" },
    { id: "p2", text: "Kein Knopf", art: "ux" },
    { id: "p3", text: "Unklar", art: "ux" },
  ],
  fertig: true,
  urteile: { "axe-1": "p1", "axe-2": "p1", "axe-3": "falsch", "ki-0": "p2", "ki-1": "neu", "ki-2": "unklar" },
};

test("15 Seiten: 5 zum Üben, 10 zum Messen, jede nur einmal", () => {
  assert.equal(SITES.filter((site) => site.gruppe === "üben").length, 5);
  assert.equal(SITES.filter((site) => site.gruppe === "messen").length, 10);
  assert.equal(new Set(SITES.map((site) => site.id)).size, 15);
});

test("Treffer und falsche Hinweise werden getrennt gezählt", () => {
  const findings = [finding("axe-1", "axe"), finding("axe-2", "axe"), finding("axe-3", "axe"), finding("axe-4", "axe"), finding("ki-0", "KI"), finding("ki-1", "KI"), finding("ki-2", "KI")];
  assert.deepEqual(score([{ rating: done, findings }, { rating: { ...done, fertig: false }, findings }]), {
    trefferMessbar: { hits: 1, total: 1 }, // zwei Hinweise auf dasselbe Problem zählen einmal
    trefferUx: { hits: 1, total: 2 },
    falschAxe: { hits: 1, total: 3 }, // axe-4 ist noch nicht bewertet
    falschKi: { hits: 0, total: 2 },
  });
});

test("beurteilt wird nur, was sicher und im Bild zu sehen ist", () => {
  const report = { findings: [finding("axe-fehler-color-contrast", "axe"), finding("axe-pruefen-color-contrast", "axe", true), finding("axe-fehler-region", "axe")] } as never;
  assert.deepEqual(claims({ report, ki: { findings: [finding("ki-0", "KI")], dropped: 0 } }).map(({ id }) => id), ["axe-fehler-color-contrast", "ki-0"]);
});

test("nach dem Abschluss bleibt die Liste fest", () => {
  assert.equal(checkChange(EMPTY_RATING, { ...done, urteile: {} }), null);
  assert.match(checkChange(EMPTY_RATING, done) ?? "", /zuerst/);
  assert.equal(checkChange(done, { ...done, urteile: { "axe-1": "neu" } }), null);
  assert.match(checkChange(done, { ...done, fertig: false }) ?? "", /abgeschlossen/);
  assert.match(checkChange(done, { ...done, probleme: [] }) ?? "", /abgeschlossen/);
  assert.match(checkChange(done, { ...done, urteile: { "axe-1": "p9" } }) ?? "", /nicht auf deiner Liste/);
});

test("ungültige Bewertungen werden abgelehnt", () => {
  assert.equal(Rating.safeParse({ ...done, urteile: { a: "vielleicht" } }).success, false);
  assert.equal(Rating.safeParse({ ...done, probleme: [{ id: "p1", text: " ", art: "ux" }] }).success, false);
});
