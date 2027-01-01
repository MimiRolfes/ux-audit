"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Report } from "../lib/report.ts";
import { EXAMPLE } from "../lib/example.ts";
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
      <div className="hero">
      <header className="intro">
        <h1>Sieh deine Webseite mit anderen Augen.</h1>
        <p>
          Seitenblick markiert direkt im Bild, wo Besucher hängen bleiben, und sagt dir, was du ändern kannst.
        </p>
        <form onSubmit={submit}>
          <label htmlFor="url">Adresse deiner Seite</label>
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
      <svg className="eye" viewBox="0 0 44 28" aria-hidden="true">
        <path d="M2 14Q22-10 42 14Q22 38 2 14z" fill="currentColor" />
        <circle cx="14" cy="14" r="7" fill="var(--accent)" />
      </svg>
      </div>
      {report ? <ReportView report={report} /> : !loading && <ReportView report={EXAMPLE} example />}
    </main>
  );
}
