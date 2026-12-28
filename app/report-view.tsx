import { useEffect, useRef, useState } from "react";
import { SEVERITIES, VIEWPORTS, type Finding, type KiInfo, type Location, type Report, type Viewport } from "../lib/report.ts";

const MAX_LOCATIONS = 10;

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

function FindingItem({ finding, open, onToggle, viewport, active, onShow }: {
  finding: Finding;
  open: boolean;
  onToggle: () => void;
  viewport: Viewport;
  active: Location | null;
  onShow: (location: Location) => void;
}) {
  const shown = finding.locations.slice(0, MAX_LOCATIONS);
  const hidden = finding.locations.length - shown.length;
  return (
    <li className="finding" data-open={open}>
      <h4>
        <button type="button" aria-expanded={open} onClick={onToggle}>{finding.problem}</button>
      </h4>
      <p className="meta">
        <span className="severity" data-severity={finding.severity}>{finding.severity}</span>
        <span>{finding.category ? `KI, ${finding.category}` : finding.source}</span>
        <span>{finding.locations.length} {finding.locations.length === 1 ? "Stelle" : "Stellen"}</span>
      </p>
      {open && (
        <ol className="locations">
          {shown.map((location) => (
            <li key={location.selector} data-active={location === active}>
              <pre tabIndex={0}>{location.html}</pre>
              <p className="fix">{location.fix}</p>
              <p className="where">
                <code>{location.selector}</code> {location.viewports.join(" und ")}
              </p>
              {location.boxes[viewport] && (
                <button type="button" className="link" onClick={() => onShow(location)}>Im Screenshot zeigen</button>
              )}
            </li>
          ))}
          {hidden > 0 && <li className="more">und {hidden} weitere</li>}
        </ol>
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

  const open = report.findings.find((finding) => finding.id === openId);
  const marks = open?.locations.slice(0, MAX_LOCATIONS) ?? [];

  function show(location: Location) {
    const box = location.boxes[viewport];
    const element = frame.current;
    if (!box || !element) return;
    setActive(location);
    element.scrollIntoView({ block: "nearest" });
    element.scrollTo({ top: ((box.y + box.height / 2) / 100) * element.scrollHeight - element.clientHeight / 2 });
  }

  function toggle(finding: Finding) {
    const opening = finding.id !== openId;
    setOpenId(opening ? finding.id : null);
    setActive(null);
    // Nur im Screenshot scrollen, nicht die ganze Seite: Sonst springt der angeklickte Hinweis weg.
    const box = opening && finding.locations[0]?.boxes[viewport];
    if (box && frame.current) frame.current.scrollTo({ top: (box.y / 100) * frame.current.scrollHeight - 80 });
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

      <div className="preview">
        <fieldset>
          <legend>Ansicht</legend>
          {VIEWPORTS.map((name) => (
            <label key={name}>
              <input type="radio" name="viewport" checked={viewport === name} onChange={() => { setViewport(name); setActive(null); }} />
              {name}
            </label>
          ))}
        </fieldset>
        <div className="frame" data-viewport={viewport} ref={frame} tabIndex={0} role="group" aria-label={`Screenshot ${viewport}`}>
          <div className="shot">
            <img src={report.screenshots[viewport]} alt={`${report.title || report.url}, Ansicht ${viewport}`} />
            {marks.map((location, index) => {
              const box = location.boxes[viewport];
              return box && (
                <span
                  key={location.selector}
                  className="mark"
                  data-active={location === active}
                  aria-hidden="true"
                  style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.width}%`, height: `${box.height}%` }}
                >
                  <b>{index + 1}</b>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div className="results">
        {groups.map(({ name, findings }) => (
          <section key={name}>
            <h3>{name}</h3>
            <ul className="findings">
              {findings.map((finding) => (
                <FindingItem
                  key={finding.id}
                  finding={finding}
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
