// Friert die Testseiten ein: Screenshots, Material für die KI und axe-Ergebnis.
// Aufruf: npm run erfassen            (nur fehlende Seiten)
//         npm run erfassen -- <id>    (diese Seite neu, solange sie noch nicht bewertet ist)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { audit } from "../lib/audit.ts";
import { capturePath, ratingPath, SITES, type Frozen } from "../lib/evaluation.ts";
import { KiError, type Material } from "../lib/ki.ts";

const only = process.argv.slice(2);
mkdirSync("auswertung/erfassung", { recursive: true });

for (const { id, url } of SITES) {
  if (only.length > 0 ? !only.includes(id) : existsSync(capturePath(id))) continue;
  if (existsSync(ratingPath(id)) && JSON.parse(readFileSync(ratingPath(id), "utf8")).fertig) {
    console.log(`${id}: schon bewertet, bleibt eingefroren`);
    continue;
  }
  try {
    let material: Material | undefined;
    const report = await audit(url, {
      ask: async (input) => {
        material = input;
        throw new KiError("Die KI-Analyse läuft getrennt.");
      },
    });
    const frozen: Frozen = { capturedAt: new Date().toISOString(), report, material: material!, ki: null };
    writeFileSync(capturePath(id), JSON.stringify(frozen));
    console.log(`${id}: ${report.findings.length} axe-Hinweise, ${material!.lines.Desktop.length} Textzeilen, "${report.title}"`);
  } catch (error) {
    console.log(`${id}: ${(error as Error).message}`);
  }
}
