import assert from "node:assert/strict";
import { test } from "node:test";
import axe from "axe-core";
import { PLAIN, plain } from "../lib/plain.ts";
import type { Finding } from "../lib/report.ts";

const finding = (id: string, source: Finding["source"], fix: string): Finding => ({
  id, source, problem: "Original", severity: "hoch", needsReview: false,
  locations: [{ selector: "p", html: "<p>", fix, viewports: [], boxes: {} }],
});

test("jeder einfache Text gehört zu einer echten axe-Regel", () => {
  const rules = new Set(axe.getRules().map((rule) => rule.ruleId));
  assert.deepEqual(Object.keys(PLAIN).filter((id) => !rules.has(id)), []);
});

test("Kontrast nennt die gemessenen Werte", () => {
  const item = finding("axe-fehler-color-contrast", "axe", "Das Element hat einen unzureichenden Kontrast von 2.73 (Vordergrundfarbe: #fff). Erwartetes Kontrastverhältnis von 4.5:1");
  assert.match(plain(item).fix(item.locations[0]!), /2,73, nötig sind 4,5\.$/);
});

test("unbekannte Regeln und KI-Hinweise behalten ihren Text", () => {
  for (const item of [finding("axe-fehler-gibt-es-nicht", "axe", "So geht es"), finding("ki-0", "KI", "So geht es")]) {
    assert.equal(plain(item).problem, "Original");
    assert.equal(plain(item).fix(item.locations[0]!), "So geht es");
  }
});
