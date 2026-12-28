import type { Page } from "playwright";
import type { Box } from "./report.ts";

export type Size = { width: number; height: number };
export type Line = { tag: string; text: string; box?: Box };

/** Rechnet Pixel in Prozent des Screenshots um. Unsichtbares und Abgeschnittenes hat keine Position. */
export function toBox(rect: Box | null, { width, height }: Size): Box | undefined {
  if (!rect || rect.width <= 0 || rect.height <= 0) return undefined;
  if (rect.x < 0 || rect.y < 0 || rect.x >= width || rect.y >= height) return undefined;
  return {
    x: (rect.x / width) * 100,
    y: (rect.y / height) * 100,
    width: (Math.min(rect.width, width - rect.x) / width) * 100,
    height: (Math.min(rect.height, height - rect.y) / height) * 100,
  };
}

export async function readBoxes(page: Page, selectors: string[], size: Size): Promise<Map<string, Box>> {
  const rects = await page.evaluate(
    (list) =>
      list.map((selector) => {
        const rect = document.querySelector(selector)?.getBoundingClientRect();
        return rect ? { x: rect.x + scrollX, y: rect.y + scrollY, width: rect.width, height: rect.height } : null;
      }),
    selectors,
  );
  const boxes = new Map<string, Box>();
  selectors.forEach((selector, index) => {
    const box = toBox(rects[index] ?? null, size);
    if (box) boxes.set(selector, box);
  });
  return boxes;
}

// Begrenzt auch die Kosten: So viel Text pro Ansicht geht höchstens an die KI.
const MAX_CHARS = 30_000;
const LINE_OVERHEAD = 25; // {"tag":"p","text":""},

/** Liest den sichtbaren Text in Lesereihenfolge, jeweils mit dem HTML-Element, in dem er steht. */
export async function readOutline(page: Page, size: Size): Promise<Line[]> {
  const lines = await page.evaluate(() => {
    const result: { tag: string; text: string; rect: Box }[] = [];
    let last: Element | null = null;
    const add = (element: Element, text: string) => {
      const clean = text.replace(/\s+/g, " ");
      if (!clean.trim()) return;
      if (element === last) result.at(-1)!.text += clean;
      else {
        const { x, y, width, height } = element.getBoundingClientRect();
        result.push({ tag: element.tagName.toLowerCase(), text: clean, rect: { x: x + scrollX, y: y + scrollY, width, height } });
      }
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
    .map(({ tag, text, rect }) => ({ tag, text: text.trim(), box: toBox(rect, size) }))
    .filter((line) => (chars += line.text.length + LINE_OVERHEAD) <= MAX_CHARS);
}
