"use client";

import { useState, type FormEvent } from "react";
import type { Report } from "../lib/report.ts";
import { ReportView } from "./report-view.tsx";

export default function Home() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const url = new FormData(event.currentTarget).get("url");
    setLoading(true);
    setError("");
    setReport(null);
    try {
      const response = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const result = await response.json();
      if (response.ok) setReport(result);
      else setError(result.error);
    } catch {
      setError("Der Server ist nicht erreichbar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1>Webseite prüfen</h1>
      <p>Prüft eine einzelne Seite auf messbare Barrieren (axe) sowie Aufbau, Verständlichkeit und Call-to-Action (KI), am Handy und am Desktop.</p>
      <form onSubmit={submit}>
        <label htmlFor="url">Adresse der Webseite</label>
        <div className="row">
          <input id="url" name="url" type="url" required maxLength={2000} placeholder="https://example.com" />
          <button disabled={loading}>Prüfen</button>
        </div>
      </form>
      <p role="status">{loading ? "Die Seite wird geprüft. Das dauert bis zu einer Minute." : ""}</p>
      <p role="alert" className="error">{error}</p>
      {report && <ReportView report={report} />}
    </main>
  );
}
