import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { z } from "zod";
import sites from "../auswertung/seiten.json" with { type: "json" };
import type { Material } from "./ki.ts";
import { isVisible, type Finding, type Report } from "./report.ts";

/** Mit den Übungsseiten wird der Prompt verbessert, nur die Messseiten zählen fürs Ergebnis. */
export type Site = { id: string; url: string; gruppe: "üben" | "messen" };
export const SITES = sites as Site[];

/** Eingefrorener Stand einer Seite, damit Mensch, axe und KI dasselbe bewerten. */
export type Frozen = {
  capturedAt: string;
  report: Report;
  material: Material;
  ki: { findings: Finding[]; dropped: number } | null;
};

export const Rating = z.object({
  probleme: z.array(
    z.object({ id: z.string().regex(/^p\d+$/), text: z.string().trim().min(1).max(500), art: z.enum(["messbar", "ux"]) }),
  ),
  /** Ab hier ist die Problemliste fest, und die Hinweise des Tools werden sichtbar. */
  fertig: z.boolean(),
  /** Hinweis-ID -> "falsch", "unklar" (kann ich nicht beurteilen, zählt nicht), "neu" (richtig, stand aber nicht auf der Liste) oder die ID des getroffenen Problems. */
  urteile: z.record(z.string(), z.string().regex(/^(falsch|neu|unklar|p\d+)$/)),
});
export type Rating = z.infer<typeof Rating>;
export const EMPTY_RATING: Rating = { probleme: [], fertig: false, urteile: {} };

const dir = join(/* turbopackIgnore: true */ process.cwd(), "auswertung");
export const capturePath = (id: string) => join(dir, "erfassung", `${id}.json`);
export const ratingPath = (id: string) => join(dir, "bewertung", `${id}.json`);

export function readFrozen(id: string): Frozen | null {
  const path = capturePath(id);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
}
export function readRating(id: string): Rating {
  const path = ratingPath(id);
  return existsSync(path) ? Rating.parse(JSON.parse(readFileSync(path, "utf8"))) : EMPTY_RATING;
}
export function writeRating(id: string, rating: Rating) {
  mkdirSync(dirname(ratingPath(id)), { recursive: true });
  writeFileSync(ratingPath(id), JSON.stringify(rating, null, 2) + "\n");
}

/** Nach dem Abschluss darf sich die Problemliste nicht mehr ändern, sonst wäre der Vergleich nicht mehr blind. */
export function checkChange(before: Rating, after: Rating): string | null {
  if (!before.fertig) return Object.keys(after.urteile).length > 0 ? "Schließe zuerst deine Liste ab." : null;
  if (!after.fertig || JSON.stringify(before.probleme) !== JSON.stringify(after.probleme)) {
    return "Deine Liste ist abgeschlossen und kann nicht mehr geändert werden.";
  }
  const ids = new Set(before.probleme.map((problem) => problem.id));
  const unknown = Object.values(after.urteile).some((urteil) => urteil.startsWith("p") && !ids.has(urteil));
  return unknown ? "Dieses Problem steht nicht auf deiner Liste." : null;
}

/**
 * Was ein Mensch am Bild beurteilen kann. Unsichtbare Code-Hinweise zählen nicht mit,
 * ebenso Punkte, bei denen axe selbst unsicher ist.
 */
export function claims(frozen: Pick<Frozen, "report" | "ki">): Finding[] {
  return [...frozen.report.findings.filter((finding) => !finding.needsReview && isVisible(finding)), ...(frozen.ki?.findings ?? [])];
}

export type Count = { hits: number; total: number };
export type Score = Record<"trefferMessbar" | "trefferUx" | "falschAxe" | "falschKi", Count>;

/** Zählt nur, was schon bewertet ist. Treffer: Jede Quelle darf jedes Problem finden. */
export function score(pages: { rating: Rating; findings: Finding[] }[]): Score {
  const result: Score = {
    trefferMessbar: { hits: 0, total: 0 },
    trefferUx: { hits: 0, total: 0 },
    falschAxe: { hits: 0, total: 0 },
    falschKi: { hits: 0, total: 0 },
  };
  for (const { rating, findings } of pages) {
    if (!rating.fertig) continue;
    const verdicts = findings.flatMap((finding) => {
      const verdict = rating.urteile[finding.id];
      return verdict && verdict !== "unklar" ? [{ source: finding.source, verdict }] : [];
    });
    for (const problem of rating.probleme) {
      const count = problem.art === "messbar" ? result.trefferMessbar : result.trefferUx;
      count.total++;
      if (verdicts.some(({ verdict }) => verdict === problem.id)) count.hits++;
    }
    for (const { source, verdict } of verdicts) {
      const count = source === "axe" ? result.falschAxe : result.falschKi;
      count.total++;
      if (verdict === "falsch") count.hits++;
    }
  }
  return result;
}
