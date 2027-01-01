import type { Box, Finding, Report, Viewport } from "./report.ts";

const SIZE: Record<Viewport, [number, number]> = { Handy: [390, 970], Desktop: [600, 480] };
type Rect = [x: number, y: number, width: number, height: number];

function box(viewport: Viewport, [x, y, width, height]: Rect): Box {
  const [w, h] = SIZE[viewport];
  return { x: (x / w) * 100, y: (y / h) * 100, width: (width / w) * 100, height: (height / h) * 100 };
}
const place = (html: string, fix: string, Desktop: Rect, Handy = Desktop): Finding["locations"][number] => ({
  selector: html,
  html,
  fix,
  viewports: ["Handy", "Desktop"],
  boxes: { Handy: box("Handy", Handy), Desktop: box("Desktop", Desktop) },
});

/** Gezeichnete Beispielseite für die Startseite. So sieht man vor der ersten Prüfung, was man bekommt. */
export const EXAMPLE: Report = {
  url: "",
  title: "Bäckerei Krume",
  screenshots: { Handy: "/beispiel-handy.svg", Desktop: "/beispiel-desktop.svg" },
  ki: { mode: "test", dropped: 0 },
  findings: [
    {
      id: "axe-fehler-image-alt",
      problem: "Abbildungen müssen einen Alternativtext besitzen.",
      severity: "kritisch",
      source: "axe",
      needsReview: false,
      locations: [
        place('<img src="krustenbrot.jpg">', "Das Element besitzt kein alt-Attribut.", [32, 290, 170, 130], [32, 400, 170, 130]),
        place('<img src="kirschkuchen.jpg">', "Das Element besitzt kein alt-Attribut.", [215, 290, 170, 130], [32, 590, 170, 130]),
        place('<img src="hoernchen.jpg">', "Das Element besitzt kein alt-Attribut.", [398, 290, 170, 130], [32, 780, 170, 130]),
      ],
    },
    {
      id: "axe-fehler-color-contrast",
      problem: "Elemente müssen einen ausreichenden Farbkontrast haben.",
      severity: "hoch",
      source: "axe",
      needsReview: false,
      locations: [
        place("<p>Täglich ab 6 Uhr, auch am Sonntag</p>", "Den Text dunkler machen.", [28, 142, 246, 26]),
      ],
    },
    {
      id: "ki-0",
      problem: "„Mehr“ verrät nicht, was kommt. Besucher wissen nicht, ob sie Brote, Preise oder die Geschichte der Bäckerei sehen.",
      severity: "mittel",
      source: "KI",
      category: "Call-to-Action",
      needsReview: false,
      locations: [place("Mehr", "Das Ziel nennen, zum Beispiel „Alle Brote ansehen“.", [32, 190, 84, 36])],
    },
  ],
};
