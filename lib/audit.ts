import type { AxeResults } from "axe-core";
import { devices, type Browser, type BrowserContextOptions } from "playwright";
import { BlockedAddressError, parseTargetUrl } from "./address.ts";
import { runAxe, toFindings } from "./axe.ts";
import { launchGuardedBrowser } from "./browser.ts";
import { analyze, type Ask } from "./ki.ts";
import { readBoxes, readOutline, type Line } from "./outline.ts";
import { clearCookieWindow, scrollThrough } from "./overlay.ts";
import { startGuardProxy, type GuardProxy, type ProxyOptions } from "./proxy.ts";
import { bySeverity, type Box, type Report, type Viewport } from "./report.ts";

const AUDIT_TIMEOUT_MS = 60_000;
const LOAD_TIMEOUT_MS = 30_000;
const MAX_SCREENSHOT_HEIGHT = 8_000;

/** Fehler, dessen Text wir der Person zeigen dürfen. */
export class AuditError extends Error {
  override name = "AuditError";
}

const deviceFor: Record<Viewport, BrowserContextOptions> = {
  Handy: devices["Pixel 7"]!,
  Desktop: { viewport: { width: 1440, height: 900 } },
};

type Capture = { url: string; title: string; lines: Line[]; firstScreen: string; screenshot: string; axe: AxeResults; boxes: Map<string, Box>; cookieWindow: boolean };

async function capture(browser: Browser, proxy: GuardProxy, url: URL, viewport: Viewport): Promise<Capture> {
  const context = await browser.newContext({
    ...deviceFor[viewport],
    locale: "de-DE",
    acceptDownloads: false,
    // Sonst sind Texte, die beim Scrollen einblenden, im Bild halb durchsichtig und der Kontrast wird falsch gemessen.
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  // Eine blockierte Hauptseite sieht für den Browser wie ein normaler Ladefehler aus. Deshalb merken wir uns das letzte Ziel.
  let target = url;
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) target = new URL(request.url());
  });
  const response = await page.goto(url.href, { waitUntil: "load", timeout: LOAD_TIMEOUT_MS }).catch((error) => {
    console.error("Laden fehlgeschlagen:", error);
    return null;
  });
  if (!response?.ok() && proxy.blocked.has(target.host)) {
    throw new BlockedAddressError("Diese Adresse ist intern oder leitet auf eine interne Adresse weiter.");
  }
  if (!response) throw new AuditError("Die Seite konnte nicht geladen werden.");
  if (!response.ok()) {
    throw new AuditError(
      `Die Seite antwortet mit Fehler ${response.status()}. Manche Seiten blockieren automatische Browser.`,
    );
  }
  if (!response.headers()["content-type"]?.includes("html")) throw new AuditError("Das ist keine HTML-Seite.");
  // Manche Seiten laden dauerhaft nach, deshalb warten wir höchstens 5 Sekunden.
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  const cookieWindow = await clearCookieWindow(page);

  const firstScreen = await page.screenshot({ type: "jpeg", quality: 70, scale: "css", animations: "disabled" });
  await scrollThrough(page, MAX_SCREENSHOT_HEIGHT);
  const size = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    height: document.documentElement.scrollHeight,
  }));
  size.height = Math.min(size.height, MAX_SCREENSHOT_HEIGHT);
  const screenshot = await page.screenshot({
    type: "jpeg",
    quality: 70,
    scale: "css",
    animations: "disabled",
    fullPage: true,
    clip: { x: 0, y: 0, ...size },
  });
  const lines = await readOutline(page, size);
  const axe = await runAxe(page);
  // Stellen in eingebetteten Seiten (iframes) haben mehrere Selektoren und bleiben ohne Position.
  const targets = [...axe.violations, ...axe.incomplete].flatMap((rule) => rule.nodes.map((node) => node.target));
  const selectors = targets.flatMap((target) => (target.length === 1 && typeof target[0] === "string" ? [target[0]] : []));
  return {
    url: page.url(),
    title: await page.title(),
    lines,
    firstScreen: firstScreen.toString("base64"),
    screenshot: `data:image/jpeg;base64,${screenshot.toString("base64")}`,
    axe,
    boxes: await readBoxes(page, [...new Set(selectors)], size),
    cookieWindow,
  };
}

async function captureBoth(input: string, proxyOptions?: ProxyOptions): Promise<Record<Viewport, Capture>> {
  const url = parseTargetUrl(input);
  const proxy = await startGuardProxy(proxyOptions);
  let browser: Browser | undefined;
  let timer: NodeJS.Timeout | undefined;
  try {
    browser = await launchGuardedBrowser(proxy);
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new AuditError("Die Prüfung hat zu lange gedauert.")), AUDIT_TIMEOUT_MS);
    });
    const [Handy, Desktop] = await Promise.race([
      Promise.all([capture(browser, proxy, url, "Handy"), capture(browser, proxy, url, "Desktop")]),
      timeout,
    ]);
    return { Handy, Desktop };
  } catch (error) {
    if (error instanceof AuditError || error instanceof BlockedAddressError) throw error;
    console.error("Prüfung fehlgeschlagen:", error);
    throw new AuditError("Die Seite konnte nicht geprüft werden.");
  } finally {
    clearTimeout(timer);
    await browser?.close();
    await proxy.close();
  }
}

export async function audit(input: string, options: { proxy?: ProxyOptions; ask?: Ask } = {}): Promise<Report> {
  const { Handy, Desktop } = await captureBoth(input, options.proxy);
  const { url, title } = Desktop;
  const { findings, ki } = await analyze(
    {
      url,
      title,
      lines: { Handy: Handy.lines, Desktop: Desktop.lines },
      firstScreens: { Handy: Handy.firstScreen, Desktop: Desktop.firstScreen },
    },
    options.ask,
  );
  return {
    url,
    title,
    screenshots: { Handy: Handy.screenshot, Desktop: Desktop.screenshot },
    findings: [...toFindings({ Handy, Desktop }), ...findings].sort(bySeverity),
    ki,
    cookieWindow: Handy.cookieWindow || Desktop.cookieWindow,
  };
}
