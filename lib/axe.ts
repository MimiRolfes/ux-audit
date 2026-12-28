import { AxeBuilder } from "@axe-core/playwright";
import axe, { type AxeResults, type ImpactValue } from "axe-core";
import de from "axe-core/locales/de.json" with { type: "json" };
import type { Page } from "playwright";
import { SEVERITIES, type Box, type Finding, type Severity, type Viewport } from "./report.ts";

const axeSource = `${axe.source};axe.configure(${JSON.stringify({ locale: de })});`;

const severityOf: Record<NonNullable<ImpactValue>, Severity> = {
  critical: "kritisch",
  serious: "hoch",
  moderate: "mittel",
  minor: "niedrig",
};

export function runAxe(page: Page): Promise<AxeResults> {
  return new AxeBuilder({ page, axeSource }).analyze();
}

/** Fasst Handy und Desktop zusammen: ein Hinweis pro Regel, jede Stelle nur einmal. */
export type AxeCapture = { axe: Pick<AxeResults, "violations" | "incomplete">; boxes: Map<string, Box> };

export function toFindings(captures: Record<Viewport, AxeCapture>): Finding[] {
  const findings = new Map<string, Finding>();
  for (const [viewport, { axe: result, boxes }] of Object.entries(captures) as [Viewport, AxeCapture][]) {
    for (const [kind, rules] of [["fehler", result.violations], ["pruefen", result.incomplete]] as const) {
      for (const rule of rules) {
        const id = `axe-${kind}-${rule.id}`;
        const severity = severityOf[rule.impact ?? "moderate"];
        const finding: Finding = findings.get(id) ?? {
          id,
          problem: rule.help,
          severity,
          source: "axe",
          needsReview: kind === "pruefen",
          locations: [],
        };
        findings.set(id, finding);
        if (SEVERITIES.indexOf(severity) < SEVERITIES.indexOf(finding.severity)) finding.severity = severity;

        for (const node of rule.nodes) {
          const selector = node.target.flat().join(" → ");
          const known = finding.locations.find((location) => location.selector === selector);
          const location =
            known ?? { selector, html: node.html, fix: node.failureSummary ?? "", viewports: [], boxes: {} };
          if (!known) finding.locations.push(location);
          location.viewports.push(viewport);
          location.boxes[viewport] = boxes.get(selector);
        }
      }
    }
  }
  return [...findings.values()];
}
