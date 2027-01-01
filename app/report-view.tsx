import { useEffect, useRef, useState } from "react";
import { boxOf, MAX_LOCATIONS, Preview, scrollToBox, whyUnmarked } from "./preview.tsx";
import { plain } from "../lib/plain.ts";
import { SEVERITIES, type Finding, type KiInfo, type Location, type Report, type Viewport } from "../lib/report.ts";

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
  const sure = findings.filter((finding) => !finding.needsReview);
  if (sure.length === 0) return "Keine Probleme gefunden.";
  const counts = SEVERITIES.map((severity) => [sure.filter((finding) => finding.severity === severity).length, severity] as const);
  const parts = counts.filter(([count]) => count > 0).map(([count, severity]) => `${count} ${severity}`);
  return `${sure.length} ${sure.length === 1 ? "Problem" : "Probleme"}: ${parts.join(", ")}.`;
}

function FindingItem({ finding, number, open, onToggle, viewport, active, onShow }: {
  finding: Finding;
  number: number;
  open: boolean;
  onToggle: () => void;
  viewport: Viewport;
  active: Location | null;
  onShow: (location: Location) => void;
}) {
  const shown = finding.locations.slice(0, MAX_LOCATIONS);
  const { problem, fix } = plain(finding);
  const sameFix = shown.length > 1 && shown.every((location) => fix(location) === fix(shown[0]!));
  const unmarked = whyUnmarked(finding, viewport);
  const hidden = finding.locations.length - shown.length;
  return (
    <li id={finding.id} className="finding" data-open={open}>
      <h4>
        <button type="button" aria-expanded={open} onClick={onToggle}><b className="number">{number}</b><span>{problem}</span></button>
      </h4>
      <p className="meta">
        <span className="severity" data-severity={finding.severity}>{finding.severity}</span>
        <span>{finding.category ? `KI, ${finding.category}` : finding.source}</span>
        <span>{finding.locations.length} {finding.locations.length === 1 ? "Stelle" : "Stellen"}</span>
      </p>
      {open && (
        <>
        {sameFix && <p className="fix">{fix(shown[0]!)}</p>}
        {unmarked && <p className="where">{unmarked}</p>}
        <ul className="locations">
          {shown.map((location, index) => (
            <li key={location.selector} data-active={location === active}>
              {!sameFix && <p className="fix">{fix(location)}</p>}
              {finding.source === "KI" && <p className="where">Stelle: „{location.html}“</p>}
              {boxOf(location, viewport) && (
                <button type="button" className="link" onClick={() => onShow(location)}>{shown.length > 1 ? `Stelle ${index + 1} im Bild zeigen` : "Im Bild zeigen"}</button>
              )}
              <details>
                <summary>Für Entwickler</summary>
                <pre tabIndex={0}>{location.html}</pre>
                {finding.source === "axe" && <p className="fix">{finding.problem}{"\n"}{location.fix}</p>}
                <p className="where"><code>{location.selector}</code> {location.viewports.join(" und ")}</p>
              </details>
            </li>
          ))}
          {hidden > 0 && <li className="more">und {hidden} weitere</li>}
        </ul>
        </>
      )}
    </li>
  );
}

export function ReportView({ report }: { report: Report }) {
  const title = useRef<HTMLHeadingElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>("Desktop");
  const [openId, setOpenId] = useState<string | null>(report.findings[0]?.id ?? null);
  const [active, setActive] = useState<Location | null>(null);

  useEffect(() => title.current?.focus(), []);

  // Unsichere Punkte nur zeigen, wenn sie offen sind. Sonst verdecken sie die echten Probleme.
  const marks = report.findings
    .map((finding, index) => ({ number: index + 1, finding }))
    .filter(({ finding }) => !finding.needsReview || finding.id === openId);

  function show(location: Location) {
    const box = boxOf(location, viewport);
    const element = frame.current;
    if (!box || !element) return;
    setActive(location);
    element.scrollIntoView({ block: "nearest" });
    scrollToBox(element, box);
  }

  function toggle(finding: Finding) {
    const opening = finding.id !== openId;
    setOpenId(opening ? finding.id : null);
    setActive(null);
    // Nur im Screenshot scrollen, nicht die ganze Seite: Sonst springt der angeklickte Hinweis weg.
    const box = opening && finding.locations.map((location) => boxOf(location, viewport)).find(Boolean);
    if (box && frame.current) scrollToBox(frame.current, box);
  }

  function select(finding: Finding) {
    setOpenId(finding.id);
    setActive(null);
    document.getElementById(finding.id)?.scrollIntoView({ block: "nearest" });
  }

  const groups = [
    { name: "Probleme", findings: report.findings.filter((finding) => !finding.needsReview) },
    { name: "Bitte selbst nachsehen", findings: report.findings.filter((finding) => finding.needsReview) },
  ].filter(({ findings }) => findings.length > 0);

  return (
    <section className="report" aria-labelledby="report-title">
      <header>
        <h2 id="report-title" ref={title} tabIndex={-1}>{summary(report.findings)}</h2>
        <p>{report.title && `${report.title}, `}<span className="url">{report.url}</span></p>
        <p>{kiText(report.ki)}</p>
      </header>

      <Preview
        screenshots={report.screenshots}
        name={report.title || report.url}
        viewport={viewport}
        onViewport={(name) => { setViewport(name); setActive(null); }}
        marks={marks}
        selected={openId}
        onSelect={select}
        active={active}
        frame={frame}
      />

      <div className="results">
        {groups.map(({ name, findings }) => (
          <section key={name}>
            <h3>{name}</h3>
            <ul className="findings">
              {findings.map((finding) => (
                <FindingItem
                  key={finding.id}
                  finding={finding}
                  number={report.findings.indexOf(finding) + 1}
                  open={finding.id === openId}
                  onToggle={() => toggle(finding)}
                  viewport={viewport}
                  active={active}
                  onShow={show}
                />
              ))}
            </ul>
          </section>
        ))}
        <p>Automatische Tests finden nicht alle Barrieren. Auch eine Seite ohne Treffer kann Hürden haben.</p>
      </div>
    </section>
  );
}
