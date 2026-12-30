// Lässt die KI die eingefrorenen Seiten bewerten. Kostet Geld und braucht ANTHROPIC_API_KEY.
// Aufruf: npm run ki-auswerten              (nur fehlende Seiten)
//         npm run ki-auswerten -- <id> ...  (diese Seiten neu, z. B. nach einer Änderung am Prompt)
import { writeFileSync } from "node:fs";
import { capturePath, readFrozen, readRating, SITES } from "../lib/evaluation.ts";
import { analyze, createAskClaude } from "../lib/ki.ts";

if (!process.env.ANTHROPIC_API_KEY) {
  console.error("ANTHROPIC_API_KEY fehlt. Trag ihn in .env.local ein.");
  process.exit(1);
}
const only = process.argv.slice(2);
const ask = createAskClaude();

for (const { id } of SITES) {
  const frozen = readFrozen(id);
  if (!frozen || (only.length > 0 ? !only.includes(id) : frozen.ki)) continue;
  if (Object.keys(readRating(id).urteile).some((key) => key.startsWith("ki-"))) {
    console.log(`${id}: KI-Hinweise sind schon bewertet, bleibt so`);
    continue;
  }
  const { findings, ki } = await analyze(frozen.material, ask);
  if (ki.mode === "aus") {
    console.log(`${id}: ${ki.reason}`);
    break;
  }
  writeFileSync(capturePath(id), JSON.stringify({ ...frozen, ki: { findings, dropped: ki.dropped } }));
  console.log(`${id}: ${findings.length} KI-Hinweise, ${ki.dropped} verworfen`);
}
