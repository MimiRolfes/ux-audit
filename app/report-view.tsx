import { useEffect, useRef, useState } from "react";
import { boxOf, Crop, MAX_LOCATIONS, Preview, scrollToBox, whyUnmarked } from "./preview.tsx";
import { plain } from "../lib/plain.ts";
import { isVisible, SEVERITIES, type Finding, type KiInfo, type Report, type Viewport } from "../lib/report.ts";

function kiText(ki: KiInfo): string {
  if (ki.mode === "aus") return `Die KI hat nicht mitgeprüft. ${ki.reason}`;
  const source =
    ki.mode === "test"
      ? "Die KI-Hinweise sind vorbereitete Testantworten, keine Live-Analyse."
      : "Die KI-Hinweise stammen live von Claude Sonnet 5.6.";
  const dropped =
    ki.dropped === 0
      ? ""
      : ` ${ki.dropped} ${ki.dropped === 1 ? "Hinweis wurde" : "Hinweise wurden"} verworfen, weil die genannte Stelle nicht auf der Seite steht.`;
  return source + dropped;
}

function summary(findings: Finding[]): string {
  const sure = findings.filter((finding) => !finding.needsReview && isVisible(finding));
  if (sure.length === 0) return "Keine sichtbaren Probleme gemessen.";
  const counts = SEVERITIES.map((severity) => [sure.filter((finding) => finding.severity === severity).length, severity] as const);
  const parts = counts.filter(([count]) => count > 0).map(([count, severity]) => `${count} ${severity}`);
  return `${sure.length} ${sure.length === 1 ? "Problem" : "Probleme"}: ${parts.join(", ")}.`;
}

function FindingItem({ finding, number, open, onToggle, viewport, screenshot, place, onPlace }: {
  finding: Finding;
  number: number;
  open: boolean;
  onToggle: () => void;
  viewport: Viewport;
  screenshot: string;
  place: number;
  onPlace: (place: number) => void;
}) {
  const count = Math.min(finding.locations.length, MAX_LOCATIONS);
  const location = finding.locations[place];
  const box = location && boxOf(location, viewport);
  const { problem, fix } = plain(finding);
  const unmarked = whyUnmarked(finding, viewport);
  return (
    <li id={finding.id} className="finding">
      <h4>
        <button type="button" aria-expanded={open} onClick={onToggle}><b className="number">{number}</b><span>{problem}</span></button>
      </h4>
      {open && location && (
        <div className="detail">
          <p className="fix"><strong>So geht es besser:</strong> {fix(location)}</p>
          {finding.source === "KI" && <p>Stelle: „{location.html}“</p>}
          {box && <Crop src={screenshot} box={box} />}
          {count > 1 && (
            <div className="pager">
              <button type="button" className="secondary" onClick={() => onPlace((place + count - 1) % count)}>Zurück</button>
              <button type="button" className="secondary" onClick={() => onPlace((place + 1) % count)}>Weiter</button>
              <span role="status">Stelle {place + 1} von {count}{finding.locations.length > count && `, insgesamt ${finding.locations.length}`}</span>
            </div>
          )}
          {unmarked ? <p className="where">{unmarked}</p> : !box && <p className="where">Diese Stelle ist in der Ansicht {viewport} nicht sichtbar.</p>}
          <p className="meta">
            <span className="severity" data-severity={finding.severity}>{finding.severity}</span>
            <span>{finding.category ? `von der KI, ${finding.category}` : "gemessen mit axe"}</span>
          </p>
          <details>
            <summary>Für Entwickler</summary>
            <pre tabIndex={0}>{location.html}</pre>
            {finding.source === "axe" && <p className="fix">{finding.problem}{"\n"}{location.fix}</p>}
            <p className="where"><code>{location.selector}</code> {location.viewports.join(" und ")}</p>
          </details>
        </div>
      )}
    </li>
  );
}

export function ReportView({ report, example = false }: { report: Report; example?: boolean }) {
  const title = useRef<HTMLHeadingElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>("Desktop");
  // Sichtbares zuerst, danach Unsicheres, ganz hinten die reinen Code-Hinweise.
  const groups = [
    { name: "Probleme", findings: report.findings.filter((finding) => isVisible(finding) && !finding.needsReview) },
    { name: "Bitte selbst nachsehen", findings: report.findings.filter((finding) => isVisible(finding) && finding.needsReview) },
    { name: "Unsichtbare Technik", technical: true, findings: report.findings.filter((finding) => !isVisible(finding)) },
  ].filter(({ findings }) => findings.length > 0);
  const ordered = groups.flatMap(({ findings }) => findings);
  const [openId, setOpenId] = useState<string | null>(ordered[0] && isVisible(ordered[0]) ? ordered[0].id : null);
  const [place, setPlace] = useState(0);

  useEffect(() => {
    if (!example) title.current?.focus();
  }, [example]);

  // Unsichere Punkte und Code-Hinweise nur zeigen, wenn sie offen sind. Sonst verdecken sie die echten Probleme.
  const marks = ordered
    .map((finding, index) => ({ number: index + 1, finding }))
    .filter(({ finding }) => (isVisible(finding) && !finding.needsReview) || finding.id === openId);

  // Nur im Screenshot scrollen, nicht die ganze Seite: Sonst springt der angeklickte Hinweis weg.
  function show(finding: Finding, index: number) {
    setPlace(index);
    const box = finding.locations[index] && boxOf(finding.locations[index], viewport);
    if (box && frame.current) scrollToBox(frame.current, box);
  }

  function toggle(finding: Finding) {
    const opening = finding.id !== openId;
    setOpenId(opening ? finding.id : null);
    // Mit der ersten Stelle beginnen, die man in dieser Ansicht auch sieht.
    if (opening) show(finding, Math.max(0, finding.locations.slice(0, MAX_LOCATIONS).findIndex((location) => boxOf(location, viewport))));
  }

  function select(finding: Finding) {
    if (finding.id !== openId) toggle(finding);
    document.getElementById(finding.id)?.scrollIntoView({ block: "nearest" });
  }

  const open = report.findings.find((finding) => finding.id === openId);
  return (
    <section className="report" aria-labelledby="report-title">
      <header>
        <h2 id="report-title" ref={title} tabIndex={-1}>{example ? "Beispiel: zwei Stellen zum Nachbessern" : summary(report.findings)}</h2>
        {!example && <p>{report.title && `${report.title}, `}<span className="url">{report.url}</span></p>}
        {!example && <p>{kiText(report.ki)}</p>}
        {report.cookieWindow && <p>Das Cookie-Fenster haben wir vorher weggeräumt, ohne zuzustimmen. Es ist nicht mitgeprüft.</p>}
      </header>

      <Preview
        screenshots={report.screenshots}
        name={report.title || report.url}
        viewport={viewport}
        onViewport={setViewport}
        marks={marks}
        selected={openId}
        onSelect={select}
        active={open?.locations[place]}
        frame={frame}
      />

      <div className="results">
        {groups.map(({ name, findings, technical }) => {
          const list = (
            <ul className="findings">
              {findings.map((finding) => (
                <FindingItem
                  key={finding.id}
                  finding={finding}
                  number={ordered.indexOf(finding) + 1}
                  open={finding.id === openId}
                  onToggle={() => toggle(finding)}
                  viewport={viewport}
                  screenshot={report.screenshots[viewport]}
                  place={place}
                  onPlace={(index) => show(finding, index)}
                />
              ))}
            </ul>
          );
          if (!technical) return <section key={name}><h3>{name}</h3>{list}</section>;
          return (
            <section key={name}>
              <h3>{name}</h3>
              <p className="where">Im Design nicht zu sehen. Wichtig für Menschen, die sich die Seite vorlesen lassen oder ohne Maus bedienen.</p>
              <details><summary>{findings.length} {findings.length === 1 ? "Hinweis" : "Hinweise"} anzeigen</summary>{list}</details>
            </section>
          );
        })}
        {!example && <p>Automatische Tests finden nicht alle Barrieren. Auch eine Seite ohne Treffer kann Hürden haben.</p>}
      </div>
    </section>
  );
}
