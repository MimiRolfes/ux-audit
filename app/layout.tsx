import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next, Bricolage_Grotesque } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Vom Braille Institute für gute Lesbarkeit entworfen. Next.js liefert die Schrift selbst aus, ohne Anfrage an Google.
const font = Atkinson_Hyperlegible_Next({ subsets: ["latin"], weight: "variable", adjustFontFallback: false });

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: "variable", variable: "--display" });

export const metadata: Metadata = {
  title: "Seitenblick",
  description: "Prüft Webseiten auf UX und Barrierefreiheit",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" className={`${font.className} ${display.variable}`}>
      <body>
        <header className="brand">
          <a href="/">
            <svg width="44" height="28" viewBox="0 0 44 28" aria-hidden="true">
              <path d="M2 14Q22-10 42 14Q22 38 2 14z" fill="currentColor" />
              <circle cx="30" cy="14" r="7" fill="var(--accent)" />
            </svg>
            Seitenblick
          </a>
        </header>
        {children}
      </body>
    </html>
  );
}
