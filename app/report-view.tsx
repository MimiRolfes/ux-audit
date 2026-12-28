import { VIEWPORTS, type Finding, type Report } from "../lib/report.ts";

const MAX_LOCATIONS = 10;

function FindingItem({ finding }: { finding: Finding }) {
  const hidden = finding.locations.length - MAX_LOCATIONS;
  return (
    <li className="finding">
      <h4>{finding.problem}</h4>
      <p>
        <span className={`severity ${finding.severity}`}>Schweregrad: {finding.severity}</span> Quelle: {finding.source}
      </p>
      <details>
        <summary>
          {finding.locations.length} {finding.locations.length === 1 ? "Stelle" : "Stellen"} und Verbesserung
        </summary>
        <ul>
          {finding.locations.slice(0, MAX_LOCATIONS).map((location) => (
            <li key={location.selector}>
              <p>
                <code>{location.selector}</code> ({location.viewports.join(" und ")})
              </p>
              <pre tabIndex={0}>{location.html}</pre>
              <p className="fix">{location.fix}</p>
            </li>
          ))}
        </ul>
        {hidden > 0 && <p>und {hidden} weitere</p>}
      </details>
    </li>
  );
}

export function ReportView({ report }: { report: Report }) {
  const groups = [
    { title: "Gefundene Probleme", findings: report.findings.filter((finding) => !finding.needsReview) },
    { title: "Manuell prüfen", findings: report.findings.filter((finding) => finding.needsReview) },
  ];
  return (
    <section aria-labelledby="report-title">
      <h2 id="report-title">Bericht: {report.title || report.url}</h2>
      <p>{report.url}</p>
      {groups.map(({ title, findings }) => (
        <section key={title}>
          <h3>{title} ({findings.length})</h3>
          {findings.length === 0 && <p>Nichts gefunden.</p>}
          <ul className="findings">
            {findings.map((finding) => <FindingItem key={finding.id} finding={finding} />)}
          </ul>
        </section>
      ))}
      <p>Automatische Tests finden nicht alle Barrieren. Kein Fehler heißt nicht barrierefrei.</p>
      <h3>Screenshots</h3>
      <div className="screenshots">
        {VIEWPORTS.map((viewport) => (
          <figure key={viewport}>
            <figcaption>{viewport}</figcaption>
            <div className="frame" tabIndex={0} role="group" aria-label={`Screenshot ${viewport}, scrollbar`}>
              <img src={report.screenshots[viewport]} alt={`${report.title || report.url}, Ansicht ${viewport}`} />
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}
