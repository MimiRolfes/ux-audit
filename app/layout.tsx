import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Vom Braille Institute für gute Lesbarkeit entworfen. Next.js liefert die Schrift selbst aus, ohne Anfrage an Google.
const font = Atkinson_Hyperlegible_Next({ subsets: ["latin"], weight: "variable", adjustFontFallback: false });

export const metadata: Metadata = {
  title: "ux-audit",
  description: "Prüft Webseiten auf UX und Barrierefreiheit",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" className={font.className}>
      <body>{children}</body>
    </html>
  );
}
