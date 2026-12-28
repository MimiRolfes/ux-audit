import type { Page } from "playwright";

export type Line = { tag: string; text: string };

const MAX_CHARS = 30_000;

/** Liest den sichtbaren Text in Lesereihenfolge, jeweils mit dem HTML-Element, in dem er steht. */
export async function readOutline(page: Page): Promise<Line[]> {
  const lines = await page.evaluate(() => {
    const result: { tag: string; text: string }[] = [];
    let last: Element | null = null;
    const add = (element: Element, text: string) => {
      const clean = text.replace(/\s+/g, " ");
      if (!clean.trim()) return;
      if (element === last) result.at(-1)!.text += clean;
      else result.push({ tag: element.tagName.toLowerCase(), text: clean });
      last = element;
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const element = node instanceof Element ? node : node.parentElement;
      if (!element || element.closest("script,style,noscript,template,option")) continue;
      if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      if (node instanceof Text) {
        add(element.closest("a,button,label,summary,h1,h2,h3,h4,h5,h6,p,li,td,th") ?? element, node.data);
      } else if (node instanceof HTMLImageElement) add(node, node.alt);
      else if (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) {
        const isButton = ["submit", "button", "reset"].includes(node.type);
        add(node, isButton ? node.value : node.placeholder);
      }
    }
    return result;
  });

  let chars = 0;
  return lines
    .map((line) => ({ ...line, text: line.text.trim() }))
    .filter((line) => (chars += line.text.length) <= MAX_CHARS);
}
