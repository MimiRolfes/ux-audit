import type { Page } from "playwright";

// Nur Ablehnen, nie zustimmen. Der ganze Knopftext muss passen: "Nur essentielle Cookies akzeptieren" ja, "Alle akzeptieren" nein.
const REJECT = new RegExp(
  `^\\s*(${[
    "((alle|alles|optionale|nicht notwendige) )?(cookies )?(ablehnen|verweigern)",
    "ablehnen und (schließen|fortfahren)",
    "nicht (einverstanden|zustimmen|akzeptieren)",
    "(nur|ausschließlich) (technisch )?(essen[tz]ielle|notwendige|erforderliche)( cookies)?( (akzeptieren|zulassen|erlauben|verwenden))?",
    "(weiter|fortfahren) ohne (einwilligung|zustimmung)",
    "(reject|decline|deny|refuse)( all| optional)?( cookies)?",
    "(only|accept only|use only) (necessary|essential)( cookies)?( only)?",
    "(necessary|essential)( cookies)? only",
  ].join("|")})\\s*$`,
  "i",
);

/**
 * Räumt ein Cookie-Fenster weg, damit es die Seite nicht verdeckt. Gibt es keinen Knopf zum Ablehnen,
 * wird das Fenster nur ausgeblendet. Liefert true, wenn etwas weggeräumt wurde.
 */
export async function clearCookieWindow(page: Page): Promise<boolean> {
  const before = page.url();
  // Manche Fenster stecken in einem iframe. Playwright-Locators sehen außerdem in offenes Shadow DOM hinein.
  for (const frame of page.frames()) {
    const button = frame
      .locator("button, a, [role=button], input[type=button], input[type=submit]")
      .filter({ hasText: REJECT, visible: true })
      .first();
    try {
      if ((await button.count()) === 0) continue;
      // "Ablehnen" kann auch zu etwas anderem gehören. Deshalb muss in der Nähe von Cookies die Rede sein.
      const aboutCookies = await button.evaluate((element) => {
        let node: Element | null = element;
        for (let step = 0; node && node !== document.body && step < 10; step++) {
          if (/cookie|einwilligung|privatsphäre|tracking|consent/i.test(node.textContent ?? "")) return true;
          const root: Node = node.getRootNode();
          node = node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
        }
        return false;
      });
      if (!aboutCookies) continue;
      await button.click({ timeout: 2_000 });
      await button.waitFor({ state: "hidden", timeout: 2_000 }).catch(() => {});
      await page.waitForLoadState("load", { timeout: 5_000 }).catch(() => {});
      if (page.url().split("#")[0] !== before.split("#")[0]) await page.goto(before, { waitUntil: "load" });
      return true;
    } catch (error) {
      console.error("Cookie-Fenster ließ sich nicht wegklicken:", error);
    }
  }
  return page.evaluate(() => {
    const floating = (element: Element) =>
      getComputedStyle(element).position === "fixed" || element.matches("dialog[open], [role=dialog], [aria-modal=true]");
    const hide = (element: Element) => (element as HTMLElement).style.setProperty("display", "none", "important");
    // Zum Fenster gehört oft noch eine leere, dunkle Fläche über der ganzen Seite.
    const hideBackdrop = (root: Document | ShadowRoot) => {
      for (const element of root.querySelectorAll("*")) {
        const { width, height } = element.getBoundingClientRect();
        const covers = width >= innerWidth && height >= innerHeight && getComputedStyle(element).position === "fixed";
        if (covers && !element.textContent?.trim() && element.contains(root.elementFromPoint(innerWidth / 2, innerHeight / 2))) hide(element);
      }
    };
    const search = (root: Document | ShadowRoot): boolean => {
      for (const element of root.querySelectorAll("*")) {
        if (element.shadowRoot && search(element.shadowRoot)) return true;
        // Bei Web-Komponenten steht der Inhalt im Shadow DOM, das Element selbst wirkt leer.
        const content = element.shadowRoot ?? element;
        if (!/cookie/i.test(content.textContent ?? "") || (content === element && !element.querySelector("button, a, [role=button], input"))) continue;
        if (!floating(element) || !element.checkVisibility()) continue;
        // Schwebende Menüs der Seite selbst nicht ausblenden, nur weil darin ein Link zu Cookies steht.
        if (root === document && element.querySelector("main, nav")) continue;
        hide(element);
        hideBackdrop(root);
        return true;
      }
      return false;
    };
    return search(document);
  });
}

/** Einmal durch die Seite scrollen: Viele Bilder und Texte erscheinen erst, wenn man sie erreicht. */
export async function scrollThrough(page: Page, maxHeight: number): Promise<void> {
  await page.evaluate(async (max) => {
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    for (let y = 0; y < Math.min(document.documentElement.scrollHeight, max); y += innerHeight * 0.8) {
      scrollTo({ top: y, behavior: "instant" });
      await wait(120);
    }
    scrollTo({ top: 0, behavior: "instant" });
    await wait(300);
  }, maxHeight);
  await page.waitForLoadState("networkidle", { timeout: 2_000 }).catch(() => {});
}
