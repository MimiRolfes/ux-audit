import type { RefObject } from "react";
import { VIEWPORTS, type Box, type Finding, type Location, type Viewport } from "../lib/report.ts";

/** Mehr Markierungen pro Hinweis würden den Screenshot zudecken. */
export const MAX_LOCATIONS = 10;

/** Manche Hinweise (Sprache, Zoom-Sperre) betreffen die ganze Seite und haben keine Stelle im Bild. */
const wholePage = ({ selector }: Location) => /^(html|head|meta|title)\b/.test(selector);
export const boxOf = (location: Location, viewport: Viewport) => (wholePage(location) ? undefined : location.boxes[viewport]);

/** Erklärt, warum ein Hinweis in dieser Ansicht keine Markierung hat. */
export function whyUnmarked({ locations }: Finding, viewport: Viewport): string | null {
  const shown = locations.slice(0, MAX_LOCATIONS);
  if (shown.some((location) => boxOf(location, viewport))) return null;
  if (shown.every(wholePage)) return "Betrifft die ganze Seite, deshalb ohne Markierung im Bild.";
  const other = VIEWPORTS.find((option) => shown.some((location) => boxOf(location, option)));
  return other ? `Nur in der Ansicht ${other} markiert.` : "Im Bild nicht sichtbar, zum Beispiel in einem zugeklappten Menü.";
}

export function scrollToBox(frame: HTMLElement, box: Box) {
  frame.scrollTo({ top: ((box.y + box.height / 2) / 100) * frame.scrollHeight - frame.clientHeight / 2 });
}

/** Ausschnitt rund um eine Stelle. Am Handy steht der Screenshot sonst zu weit weg vom Hinweis. */
export function Crop({ src, box }: { src: string; box: Box }) {
  const zoom = Math.min(400, Math.max(100, 6000 / Math.max(box.width, 1)));
  // Prozente in translate beziehen sich auf das Bild selbst. So liegt die Mitte der Stelle in der Mitte des Ausschnitts.
  const transform = `translate(-${box.x + box.width / 2}%, -${box.y + box.height / 2}%)`;
  return (
    <div className="crop" aria-hidden="true">
      <div style={{ width: `${zoom}%`, transform }}>
        <img src={src} alt="" />
        <span className="mark" data-selected="true" style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.width}%`, height: `${box.height}%` }} />
      </div>
    </div>
  );
}

/** Screenshot, in dem jede Markierung die Nummer ihres Hinweises trägt, umschaltbar zwischen Handy und Desktop. */
export function Preview({ screenshots, name, viewport, onViewport, marks, selected, active = null, onSelect, frame }: {
  screenshots: Record<Viewport, string>;
  name: string;
  viewport: Viewport;
  onViewport: (viewport: Viewport) => void;
  marks: { number: number; finding: Finding }[];
  selected: string | null;
  active?: Location | null;
  onSelect: (finding: Finding) => void;
  frame: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="preview">
      <fieldset>
        <legend>Ansicht</legend>
        {VIEWPORTS.map((option) => (
          <label key={option}>
            <input type="radio" name="viewport" checked={viewport === option} onChange={() => onViewport(option)} />
            {option}
          </label>
        ))}
      </fieldset>
      <div className="frame" data-viewport={viewport} ref={frame} tabIndex={0} role="group" aria-label={`Screenshot ${viewport}`}>
        <div className="shot">
          <img src={screenshots[viewport]} alt={`${name}, Ansicht ${viewport}`} />
          {marks.flatMap(({ number, finding }) => finding.locations
            .slice(0, MAX_LOCATIONS)
            .filter((location) => boxOf(location, viewport))
            // Alle Stellen nur beim gewählten Hinweis, sonst eine. Mehr verdeckt den Screenshot.
            .slice(0, finding.id === selected ? undefined : 1)
            .map((location) => {
            const box = boxOf(location, viewport);
            // Nur eine Abkürzung für die Maus: Dieselbe Auswahl gibt es als Knopf in der Liste.
            return box && (
              <span
                key={`${finding.id} ${location.selector}`}
                className="mark"
                data-selected={finding.id === selected}
                data-active={location === active}
                onClick={() => onSelect(finding)}
                aria-hidden="true"
                style={{ left: `${box.x}%`, top: `${box.y}%`, width: `${box.width}%`, height: `${box.height}%` }}
              >
                <b>{number}</b>
              </span>
            );
          }))}
        </div>
      </div>
    </div>
  );
}
