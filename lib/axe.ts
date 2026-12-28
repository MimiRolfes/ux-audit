import { AxeBuilder } from "@axe-core/playwright";
import axe, { type AxeResults, type ImpactValue } from "axe-core";
import de from "axe-core/locales/de.json" with { type: "json" };
import type { Page } from "playwright";
import { SEVERITIES, type Finding, type Severity, type Viewport } from "./report.ts";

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
export function toFindings(results: Record<Viewport, Pick<AxeResults, "violations" | "incomplete">>): Finding[] {
  const findings = new Map<string, Finding>();
  for (const [viewport, result] of Object.entries(results) as [Viewport, AxeResults][]) {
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
          if (known) known.viewports.push(viewport);
          else {
            finding.locations.push({ selector, html: node.html, fix: node.failureSummary ?? "", viewports: [viewport] });
          }
        }
      }
    }
  }
  return [...findings.values()].sort(
    (a, b) =>
      Number(a.needsReview) - Number(b.needsReview) ||
      SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity),
  );
}
