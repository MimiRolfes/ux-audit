import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createBudget, createVisitorLimit, DAILY_BUDGET_USD } from "../lib/limits.ts";

const tempFile = () => join(mkdtempSync(join(tmpdir(), "ux-audit-")), "neu", "budget.json");

test("10 Prüfungen pro Stunde und IP, danach erst wieder nach Ablauf", () => {
  let now = 0;
  const enter = createVisitorLimit(() => now);
  for (let i = 0; i < 10; i++) enter("1.1.1.1")();
  assert.throws(() => enter("1.1.1.1"), /in 60 Min/);
  enter("2.2.2.2")();
  now = 60 * 60 * 1000;
  enter("1.1.1.1")();
});

test("höchstens zwei Prüfungen gleichzeitig, abgelehnte zählen nicht mit", () => {
  const enter = createVisitorLimit();
  const leave = enter("a");
  enter("b");
  for (let i = 0; i < 20; i++) assert.throws(() => enter("c"), { name: "LimitError" });
  leave();
  enter("c");
});

test("das Tagesbudget gilt für alle, übersteht einen Neustart und beginnt täglich neu", () => {
  const file = tempFile();
  let day = "2026-12-28";
  const start = () => createBudget(file, () => day);
  const settle = start()(DAILY_BUDGET_USD);
  assert.throws(() => start()(0.01), { name: "LimitError" });
  settle(0.1);
  start()(0.2);
  assert.throws(() => start()(0.1), { name: "LimitError" });
  day = "2026-12-29";
  start()(0.3);
});

test("bei beschädigter Budget-Datei wird kein Geld ausgegeben", () => {
  const file = join(mkdtempSync(join(tmpdir(), "ux-audit-")), "budget.json");
  for (const content of ["kaputt", "{}", '{"day":"x","usd":null}']) {
    writeFileSync(file, content);
    assert.throws(() => createBudget(file)(0.01));
  }
});

test("31 Tage bleiben unter 10 Dollar", () => assert.ok(DAILY_BUDGET_USD * 31 <= 10.000001));
