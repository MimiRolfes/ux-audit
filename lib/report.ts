export const SEVERITIES = ["kritisch", "hoch", "mittel", "niedrig"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const VIEWPORTS = ["Handy", "Desktop"] as const;
export type Viewport = (typeof VIEWPORTS)[number];

export type Location = {
  selector: string;
  html: string;
  /** Was genau an dieser Stelle zu verbessern ist. */
  fix: string;
  viewports: Viewport[];
};

export type Finding = {
  id: string;
  problem: string;
  severity: Severity;
  source: "axe" | "KI";
  /** true, wenn axe sich nicht sicher ist und ein Mensch nachsehen muss. */
  needsReview: boolean;
  locations: Location[];
};

export type Report = {
  url: string;
  title: string;
  screenshots: Record<Viewport, string>;
  findings: Finding[];
};
