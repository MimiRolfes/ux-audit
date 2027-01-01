"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import type { Rating } from "../../../lib/evaluation.ts";
import type { Finding, Viewport } from "../../../lib/report.ts";
import { plain } from "../../../lib/plain.ts";
import { boxOf, Crop, Preview, scrollToBox, whyUnmarked } from "../../preview.tsx";

const ART = { messbar: "Messbar (Kontrast, Größe, Abstand)", ux: "UX (Aufbau, Verständlichkeit, Call-to-Action)" };

export function RatingView({ id, host, next, screenshots, saved, findings, kiPending }: {
  id: string;
  host: string;
  next: string | null;
  screenshots: Record<Viewport, string>;
  saved: Rating;
  findings: Finding[];
  kiPending: boolean;
}) {
  const router = useRouter();
  const frame = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>("Desktop");
  const [rating, setRating] = useState(saved);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  async function save(change: Partial<Rating>): Promise<boolean> {
    const before = rating;
    const after = { ...rating, ...change };
    setRating(after);
    setError("");
    const response = await fetch(`/api/auswertung/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(after),
    }).catch(() => null);
    if (response?.ok) return true;
    setRating(before);
    setError((await response?.json().catch(() => null))?.error ?? "Nicht gespeichert. Der Server ist nicht erreichbar.");
    return false;
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const highest = Math.max(0, ...rating.probleme.map((problem) => Number(problem.id.slice(1))));
    const problem = { id: `p${highest + 1}`, text: String(data.get("text")).trim(), art: data.get("art") as "messbar" | "ux" };
    if (!problem.text) return;
    // Sofort leeren, damit schon getippter Text der nächsten Notiz nicht verloren geht.
    const text = form.elements.namedItem("text") as HTMLTextAreaElement;
    text.value = "";
    text.focus();
    if (!(await save({ probleme: [...rating.probleme, problem] })) && !text.value) text.value = problem.text;
  }

  async function finish() {
    const question = `Liste mit ${rating.probleme.length} Problemen abschließen? Danach kannst du sie nicht mehr ändern.`;
    if (confirm(question) && (await save({ fertig: true }))) router.refresh();
  }

  function show(finding: Finding) {
    setSelected(finding.id);
    frame.current?.scrollIntoView({ block: "nearest" });
    const box = finding.locations.map((location) => boxOf(location, viewport)).find(Boolean);
    if (box && frame.current) scrollToBox(frame.current, box);
  }

  function select(finding: Finding) {
    setSelected(finding.id);
    document.getElementById(finding.id)?.scrollIntoView({ block: "nearest" });
  }

  return (
    <main>
      <p><Link href="/auswertung">Alle Seiten</Link></p>
      <section className="report">
        <header>
          <h1 className="small">{host}</h1>
          <p>
            {rating.fertig
              ? "Vergleiche jetzt jeden Hinweis mit deiner Liste. Die Nummern im Bild gehören zu den Hinweisen."
              : "Sieh dir beide Ansichten an und notiere, was dich stört. Was das Tool gefunden hat, siehst du erst nach dem Abschließen."}
          </p>
        </header>
        <Preview
          screenshots={screenshots}
          name={host}
          viewport={viewport}
          onViewport={setViewport}
          marks={findings.map((finding, index) => ({ number: index + 1, finding }))}
          selected={selected}
          onSelect={select}
          frame={frame}
        />
        <div className="results">
          <p role="alert" className="error">{error}</p>
          {!rating.fertig && (
            <form className="note" onSubmit={add}>
              <label htmlFor="text">Problem und Stelle</label>
              <textarea id="text" name="text" required maxLength={500} rows={3} />
              <fieldset>
                <legend>Art</legend>
                {Object.entries(ART).map(([value, name]) => (
                  <label key={value}>
                    <input type="radio" name="art" value={value} required defaultChecked={value === "ux"} /> {name}
                  </label>
                ))}
              </fieldset>
              <button className="primary">Notieren</button>
            </form>
          )}
          <section>
            <h2 className="small">Deine Liste ({rating.probleme.length})</h2>
            {rating.probleme.length === 0 && <p>{rating.fertig ? "Du hast keine Probleme notiert." : "Noch leer."}</p>}
            <ol className="problems">
              {rating.probleme.map((problem) => (
                <li key={problem.id}>
                  {problem.text} <span className="where">{problem.art === "ux" ? "UX" : "messbar"}</span>{" "}
                  {!rating.fertig && (
                    <button
                      type="button"
                      className="link"
                      aria-label={`Löschen: ${problem.text}`}
                      onClick={() => save({ probleme: rating.probleme.filter((other) => other !== problem) })}
                    >
                      Löschen
                    </button>
                  )}
                </li>
              ))}
            </ol>
            {!rating.fertig && <button type="button" className="secondary" onClick={finish}>Liste abschließen</button>}
          </section>
          {rating.fertig && (
            <section>
              <h2 className="small">Hinweise des Tools ({findings.length})</h2>
              <ul className="findings">
                {findings.map((finding, index) => (
                  <li key={finding.id} id={finding.id} className="finding" data-selected={finding.id === selected}>
                    <h3 className="claim"><b className="number">{index + 1}</b> {plain(finding).problem}</h3>
                    <p className="meta">
                      <span className="severity" data-severity={finding.severity}>{finding.severity}</span>
                      <span>{finding.category ? `KI, ${finding.category}` : finding.source}</span>
                      {whyUnmarked(finding, viewport) ?? (
                        <button type="button" className="link" aria-label={`Hinweis ${index + 1} im Bild zeigen`} onClick={() => show(finding)}>
                          Im Bild zeigen
                        </button>
                      )}
                    </p>
                    <p className="fix">{finding.locations[0] && plain(finding).fix(finding.locations[0])}</p>
                    {finding.locations.map((location) => boxOf(location, viewport)).filter((box) => box !== undefined).slice(0, 1).map((box) => (
                      <Crop key={viewport} src={screenshots[viewport]} box={box} />
                    ))}
                    <label className="verdict">
                      Dein Urteil
                      <select
                        value={rating.urteile[finding.id] ?? ""}
                        onChange={(event) => save({ urteile: { ...rating.urteile, [finding.id]: event.target.value } })}
                      >
                        <option value="" disabled>Bitte wählen</option>
                        <option value="falsch">Falsch, das ist kein Problem</option>
                        <option value="neu">Richtig, stand nicht auf meiner Liste</option>
                        <option value="unklar">Kann ich nicht beurteilen</option>
                        {rating.probleme.map((problem, index) => (
                          <option key={problem.id} value={problem.id}>Trifft {index + 1}: {problem.text.slice(0, 60)}</option>
                        ))}
                      </select>
                    </label>
                  </li>
                ))}
              </ul>
              {findings.length === 0 && <p>Gemessen wurde hier nichts, was man im Bild sieht.</p>}
              {kiPending && <p>Die KI-Hinweise fehlen noch. Du bewertest sie später hier.</p>}
              {next && <p><Link href={`/auswertung/${next}`}>Weiter zur nächsten Seite</Link></p>}
            </section>
          )}
        </div>
      </section>
    </main>
  );
}
