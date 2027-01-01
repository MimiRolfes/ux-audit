export const SEVERITIES = ["kritisch", "hoch", "mittel", "niedrig"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const VIEWPORTS = ["Handy", "Desktop"] as const;
export type Viewport = (typeof VIEWPORTS)[number];

export const CATEGORIES = ["Aufbau", "Verständlichkeit", "Call-to-Action"] as const;

/** Position im Screenshot, alle Werte in Prozent. */
export type Box = { x: number; y: number; width: number; height: number };

export type Location = {
  /** CSS-Selektor (axe) oder HTML-Element (KI). */
  selector: string;
  /** HTML-Ausschnitt (axe) oder Zitat (KI). */
  html: string;
  /** Was genau an dieser Stelle zu verbessern ist. */
  fix: string;
  viewports: Viewport[];
  boxes: Partial<Record<Viewport, Box>>;
};

export type Finding = {
  id: string;
  problem: string;
  severity: Severity;
  source: "axe" | "KI";
  category?: (typeof CATEGORIES)[number];
  /** true, wenn axe sich nicht sicher ist und ein Mensch nachsehen muss. */
  needsReview: boolean;
  locations: Location[];
};

const VISIBLE_RULES = ["color-contrast", "link-in-text-block", "target-size"];

/** Design-Hinweise sieht man im Bild. Alles andere von axe betrifft nur den Code, zum Beispiel fehlende Namen beim Vorlesen. */
export function isVisible({ source, id }: Pick<Finding, "source" | "id">): boolean {
  return source === "KI" || VISIBLE_RULES.includes(id.replace(/^axe-(fehler|pruefen)-/, ""));
}

/** Ob die KI mitgeprüft hat. "dropped" zählt Hinweise, deren Stelle es auf der Seite nicht gibt. */
export type KiInfo = { mode: "live" | "test"; dropped: number } | { mode: "aus"; reason: string };

export function bySeverity(a: Finding, b: Finding): number {
  return (
    Number(a.needsReview) - Number(b.needsReview) || SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity)
  );
}

export type Report = {
  url: string;
  title: string;
  screenshots: Record<Viewport, string>;
  findings: Finding[];
  ki: KiInfo;
  /** true, wenn vor der Prüfung ein Cookie-Fenster weggeräumt wurde. */
  cookieWindow?: boolean;
};
