import type { RefObject } from "react";
import { VIEWPORTS, type Box, type Location, type Viewport } from "../lib/report.ts";

export function scrollToBox(frame: HTMLElement, box: Box) {
  frame.scrollTo({ top: ((box.y + box.height / 2) / 100) * frame.scrollHeight - frame.clientHeight / 2 });
}

/** Screenshot mit nummerierten Markierungen, umschaltbar zwischen Handy und Desktop. */
export function Preview({ screenshots, name, viewport, onViewport, marks, active = null, frame }: {
  screenshots: Record<Viewport, string>;
  name: string;
  viewport: Viewport;
  onViewport: (viewport: Viewport) => void;
  marks: Location[];
  active?: Location | null;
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
  );
}
