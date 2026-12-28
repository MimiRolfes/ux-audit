import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const HOUR_MS = 60 * 60 * 1000;
const MAX_PER_HOUR = 10;
const MAX_PARALLEL = 2; // Jede Prüfung startet einen eigenen Browser.
export const DAILY_BUDGET_USD = 10 / 31; // höchstens 10 $ im Monat

export class LimitError extends Error {
  override name = "LimitError";
}

/**
 * ponytail: Zähler liegt im Arbeitsspeicher, reicht für einen Server.
 * Bei mehreren Servern gehört er in eine gemeinsame Datenbank wie Redis.
 */
export function createVisitorLimit(now: () => number = Date.now) {
  const visits = new Map<string, number[]>();
  let running = 0;

  /** Reserviert einen Platz und gibt eine Funktion zurück, die ihn wieder freigibt. */
  return function enter(ip: string): () => void {
    for (const [key, times] of visits) {
      const recent = times.filter((time) => time > now() - HOUR_MS);
      if (recent.length > 0) visits.set(key, recent);
      else visits.delete(key);
    }
    const own = visits.get(ip) ?? [];
    if (own.length >= MAX_PER_HOUR) {
      const minutes = Math.ceil((own[0]! + HOUR_MS - now()) / 60_000);
      throw new LimitError(`Du hast ${MAX_PER_HOUR} Prüfungen in einer Stunde gestartet. Die nächste geht in ${minutes} Min.`);
    }
    if (running >= MAX_PARALLEL) {
      throw new LimitError("Gerade laufen schon andere Prüfungen. Versuch es in einer Minute noch einmal.");
    }
    visits.set(ip, [...own, now()]);
    running++;
    return () => {
      running--;
    };
  };
}

/**
 * Tagesbudget für alle zusammen. Steht in einer Datei, damit ein Neustart es nicht zurücksetzt.
 * Lesen und Schreiben sind synchron, deshalb können sich zwei Prüfungen nicht überholen.
 */
export function createBudget(
  file = join(/* turbopackIgnore: true */ process.cwd(), ".data", "budget.json"),
  today: () => string = () => new Date().toLocaleDateString("sv-SE"),
) {
  function spent(): number {
    let content: string;
    try {
      content = readFileSync(file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0;
      throw error;
    }
    const { day, usd } = JSON.parse(content);
    // Lieber keine KI als unbegrenzte Kosten, falls die Datei kaputt ist.
    if (typeof day !== "string" || !Number.isFinite(usd)) throw new Error(`${file} ist beschädigt.`);
    return day === today() ? usd : 0;
  }
  function add(usd: number) {
    const total = Math.max(0, spent() + usd);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ day: today(), usd: total }));
  }

  /** Bucht vor dem Aufruf den höchstmöglichen Preis. "settle" ersetzt ihn danach durch den echten. */
  return function reserve(maxUsd: number): (actualUsd: number) => void {
    if (spent() + maxUsd > DAILY_BUDGET_USD) {
      throw new LimitError("Das Tagesbudget für die KI ist aufgebraucht. Morgen geht es weiter.");
    }
    add(maxUsd);
    const day = today();
    return (actualUsd) => {
      if (day === today()) add(actualUsd - maxUsd);
    };
  };
}
