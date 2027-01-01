import Link from "next/link";
import { claims, readFrozen, readRating, score, SITES, type Count } from "../../lib/evaluation.ts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Auswertung, Seitenblick" };

function percent({ hits, total }: Count): string {
  return total === 0 ? "noch nichts bewertet" : `${Math.round((hits / total) * 100)} % (${hits} von ${total})`;
}

export default function EvaluationPage() {
  const pages = SITES.map((site) => {
    const frozen = readFrozen(site.id);
    const rating = readRating(site.id);
    const findings = frozen ? claims(frozen) : [];
    const open = findings.filter((finding) => !rating.urteile[finding.id]).length;
    const status = !frozen
      ? "noch nicht erfasst"
      : !rating.fertig
        ? rating.probleme.length === 0 ? "offen" : `${rating.probleme.length} notiert, noch nicht abgeschlossen`
        : open > 0 ? `${open} Hinweise zu prüfen` : frozen.ki ? "fertig" : "fertig, KI-Hinweise fehlen noch";
    return { ...site, rating, findings, status, frozen: frozen !== null };
  });
  const result = score(pages.filter((page) => page.gruppe === "messen"));

  return (
    <main>
      <header className="intro">
        <h1>Auswertung</h1>
        <p>Notiere zu jeder Seite zuerst deine eigenen Probleme. Erst danach siehst du, was das Tool gefunden hat.</p>
      </header>
      {(["üben", "messen"] as const).map((gruppe) => (
        <section key={gruppe} className="sites">
          <h2>{gruppe === "üben" ? "Zum Üben" : "Für das Ergebnis"}</h2>
          <ul className="findings">
            {pages.filter((page) => page.gruppe === gruppe).map((page) => (
              <li key={page.id} className="finding">
                {page.frozen ? <Link href={`/auswertung/${page.id}`}>{new URL(page.url).hostname}</Link> : new URL(page.url).hostname}
                <span className="meta">{page.status}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section className="sites">
        <h2>Ergebnis der 10 Messseiten</h2>
        <dl className="scores">
          <dt>Messbare Probleme gefunden</dt><dd>{percent(result.trefferMessbar)}</dd>
          <dt>UX-Probleme gefunden</dt><dd>{percent(result.trefferUx)}</dd>
          <dt>Falsche gemessene Hinweise</dt><dd>{percent(result.falschAxe)}</dd>
          <dt>Falsche Hinweise der KI</dt><dd>{percent(result.falschKi)}</dd>
        </dl>
      </section>
    </main>
  );
}
