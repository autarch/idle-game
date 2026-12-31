import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

// Past the suffixes, a number is written like 6.40e+16, and not everybody reads that. A mouse over
// such a number shows it written out, and a dotted line under the number says that there is
// something to see. The text on the page is all there is to go by, so it is the number as it
// stands there, with as many digits as the page shows.

// From a quadrillion up, which is where the suffixes end. One name for each step of 1000.
const FIRST_POWER = 15;
const NAMES = [
  "quadrillion",
  "quintillion",
  "sextillion",
  "septillion",
  "octillion",
  "nonillion",
  "decillion",
];

const SHORT = /(-?\$?)(\d)(?:\.(\d+))?e\+(\d+)/g;

// Too many zeros to be read by anyone. It also keeps a made-up exponent from filling the memory.
const MOST_ZEROS = 60;

function written(lead: string, decimals: string, power: number): string | null {
  const zeros = power - decimals.length;
  if (zeros < 0 || zeros > MOST_ZEROS) {
    return null;
  }
  // By hand and not as a number, which would show the noise in the last digits of a float.
  const digits = `${lead}${decimals}${"0".repeat(zeros)}`.replace(/^0+(?=\d)/, "");
  return digits.replace(/\B(?=(\d{3})+$)/g, ",");
}

function named(lead: string, decimals: string, power: number): string {
  const name = NAMES[Math.floor((power - FIRST_POWER) / 3)];
  if (power < FIRST_POWER || name === undefined) {
    return "";
  }
  const count = Number(`${lead}.${decimals || "0"}`) * 10 ** (power % 3);
  return ` (${Number(count.toPrecision(3))} ${name})`;
}

// One number in a text that is written short.
export interface ShortNumber {
  // Where it is in the text, from `start` up to `end`.
  start: number;
  end: number;
  // What a mouse over it says.
  full: string;
}

const LEAD_IN = /-?\$?$/;
const SIGN = /^-?\$?$/;

// Every number in this text that is written short and can be written out. `before` is the text
// right in front of it on the page, for when that is a piece of its own: a minus or a dollar sign
// at its end belongs to a number that this text starts with.
export function shortNumbers(text: string, before = ""): ShortNumber[] {
  const found: ShortNumber[] = [];
  for (const match of text.matchAll(SHORT)) {
    const [short, own = "", lead = "", decimals = "", exponent = ""] = match;
    const outside = match.index === 0 ? (LEAD_IN.exec(before)?.[0] ?? "") : "";
    const sign = SIGN.test(outside + own) ? outside + own : own;
    const power = Number(exponent);
    const full = written(lead, decimals, power);
    if (full !== null) {
      const said = `${sign}${short.slice(own.length)}`;
      found.push({
        start: match.index,
        end: match.index + short.length,
        full: `${said} is ${sign}${full}${named(lead, decimals, power)}`,
      });
    }
  }
  return found;
}

// A line for each number in this text that is written short, and nothing if there is none.
export function fullNumbers(text: string): string {
  return [...new Set(shortNumbers(text).map(({ full }) => full))].join("\n");
}

// The name of the highlight that style.css draws a dotted line under.
const HIGHLIGHT = "full-number";

interface Mark {
  range: Range;
  full: string;
}

// A title that something else has set is left alone. `data-full` has the one from here, so that it
// can be told apart and taken away again.
const hasOwnTitle = (element: HTMLElement): boolean =>
  element.title !== "" && element.title !== element.dataset.full;

// Finds every short number on the page, by the element whose text it is in. The numbers are plain
// text in a few hundred places, many of them in the middle of a sentence, and Preact owns that
// text. So nothing is wrapped around them: a range marks each one where it stands.
function findMarks(page: HTMLElement): Map<Element, Mark[]> {
  const marks = new Map<Element, Mark[]>();
  const texts = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  for (let node = texts.nextNode(); node !== null; node = texts.nextNode()) {
    const text = node.nodeValue ?? "";
    const element = node.parentElement;
    // Every short number has this in it, and next to no other text does.
    if (!text.includes("e+") || element === null || hasOwnTitle(element)) {
      continue;
    }
    const previous = node.previousSibling;
    const before = previous?.nodeType === Node.TEXT_NODE ? (previous.nodeValue ?? "") : "";
    for (const { start, end, full } of shortNumbers(text, before)) {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      marks.set(element, [...(marks.get(element) ?? []), { range, full }]);
    }
  }
  return marks;
}

function isOver({ range }: Mark, x: number, y: number): boolean {
  return [...range.getClientRects()].some(
    ({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom,
  );
}

// Draws a dotted line under every short number on the page, and sets `title` on the element under
// the mouse while the mouse is on such a number. Only then: a title on the element for good would
// show over the whole sentence that the number is in.
export function useFullNumbers(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const page = root.current;
    if (page === null) {
      return;
    }
    // Not every browser can draw on a range. The mouse works without it.
    const drawn = typeof Highlight === "undefined" ? null : new Highlight();
    if (drawn !== null) {
      CSS.highlights.set(HIGHLIGHT, drawn);
    }
    let marks = new Map<Element, Mark[]>();
    let titled: HTMLElement | null = null;
    let mouse: { target: EventTarget | null; x: number; y: number } | null = null;

    const untitle = () => {
      if (titled !== null && !hasOwnTitle(titled)) {
        titled.removeAttribute("title");
        delete titled.dataset.full;
      }
      titled = null;
    };
    const under = (): Mark | undefined => {
      const target = mouse?.target;
      return mouse !== null && target instanceof HTMLElement && !hasOwnTitle(target)
        ? marks.get(target)?.find((each) => isOver(each, mouse?.x ?? 0, mouse?.y ?? 0))
        : undefined;
    };
    const point = () => {
      const target = mouse?.target;
      const mark = under();
      if (mark === undefined || !(target instanceof HTMLElement)) {
        untitle();
        return;
      }
      if (titled !== target) {
        untitle();
      }
      if (target.title !== mark.full) {
        target.title = mark.full;
        target.dataset.full = mark.full;
      }
      titled = target;
    };
    const look = () => {
      marks = findMarks(page);
      if (drawn !== null) {
        drawn.clear();
        for (const { range } of [...marks.values()].flat()) {
          drawn.add(range);
        }
      }
      // A number under a mouse that lies still keeps the title it has, even when the number has
      // gone up since. A title that changes ten times a second would give the browser no rest to
      // show it in. It only goes away when there is no short number under the mouse any more.
      if (under() === undefined) {
        untitle();
      }
    };
    const move = ({ target, clientX, clientY }: MouseEvent) => {
      mouse = { target, x: clientX, y: clientY };
      point();
    };
    const leave = () => {
      mouse = null;
      untitle();
    };

    // A redraw that changes a text empties the ranges in it. The observer is told once after the
    // whole redraw and before the page is painted, so the dots never go away for the eye.
    const changes = new MutationObserver(look);
    changes.observe(page, { subtree: true, childList: true, characterData: true });
    page.addEventListener("mousemove", move);
    page.addEventListener("mouseleave", leave);
    look();
    return () => {
      changes.disconnect();
      page.removeEventListener("mousemove", move);
      page.removeEventListener("mouseleave", leave);
      untitle();
      CSS.highlights?.delete(HIGHLIGHT);
    };
  }, [root]);
}
