"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Report } from "../lib/report.ts";
import { ReportView } from "./report-view.tsx";

const EXAMPLES = [
  { name: "W3C-Demoseite mit Fehlern", url: "https://www.w3.org/WAI/demos/bad/before/home.html" },
  { name: "playwright.dev", url: "https://playwright.dev/" },
  { name: "example.com", url: "https://example.com/" },
];

export default function Home() {
  const input = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    setReport(null);
    try {
      const response = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: input.current?.value }),
      });
      const result = await response.json();
      if (response.ok) setReport(result);
      else setError(result.error);
    } catch {
      setError("Der Server ist nicht erreichbar. Läuft er noch?");
    } finally {
      setLoading(false);
    }
  }

  function choose(url: string) {
    if (!input.current) return;
    input.current.value = url;
    input.current.focus();
  }

  return (
    <main>
      <header className="intro">
        <h1>Wo hakt es auf deiner Webseite?</h1>
        <p>
          Du bekommst Screenshots von Handy und Desktop, auf denen die Problemstellen markiert sind. Kontraste, Beschriftungen
          und andere messbare Barrieren prüft axe. Aufbau, Verständlichkeit und Call-to-Action bewertet eine KI.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="url">Adresse der Seite</label>
          <div className="row">
            <input ref={input} id="url" type="url" required maxLength={2000} placeholder="https://" aria-describedby="examples" />
            <button className="primary" aria-disabled={loading}>{loading ? "Wird geprüft" : "Seite prüfen"}</button>
          </div>
          <p id="examples" className="examples">
            Zum Ausprobieren:{" "}
            {EXAMPLES.map(({ name, url }) => (
              <button key={url} type="button" className="link" onClick={() => choose(url)}>{name}</button>
            ))}
          </p>
        </form>
        <p role="status" className="status">{loading ? "Die Seite wird geladen und geprüft. Das dauert höchstens drei Minuten." : ""}</p>
        <p role="alert" className="error">{error}</p>
      </header>
      {report && <ReportView report={report} />}
    </main>
  );
}
