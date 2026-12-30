import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

// Past the suffixes, a number is written like 6.40e+16, and not everybody reads that. A mouse over
// such a number shows it written out. The text on the page is all there is to go by, so it is the
// number as it stands there, with as many digits as the page shows.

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

// What a mouse over this text should say: a line for each number in it that is written short, and
// nothing if there is none.
export function fullNumbers(text: string): string {
  const lines: string[] = [];
  for (const [short, sign = "", lead = "", decimals = "", exponent = ""] of text.matchAll(SHORT)) {
    const power = Number(exponent);
    const full = written(lead, decimals, power);
    if (full !== null) {
      lines.push(`${short} is ${sign}${full}${named(lead, decimals, power)}`);
    }
  }
  return [...new Set(lines)].join("\n");
}

// The text that is in this element itself, without what is in the elements inside it. Those get
// a mouse of their own. Nothing goes between the pieces: a dollar sign and its number can be two
// of them.
function ownText(element: HTMLElement): string {
  return [...element.childNodes]
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.nodeValue ?? "")
    .join("");
}

// Brings the title of one element up to date. A title that something else has set is left alone:
// `data-full` has the one from here, so that it can be told apart and taken away again.
function refresh(element: HTMLElement): void {
  const ours = element.dataset.full !== undefined && element.title === element.dataset.full;
  if (element.title !== "" && !ours) {
    return;
  }
  const full = fullNumbers(ownText(element));
  if (full !== "") {
    element.title = full;
    element.dataset.full = full;
  } else if (ours) {
    element.removeAttribute("title");
    delete element.dataset.full;
  }
}

// Sets `title` on whatever the mouse is over, if there is a short number in it. One listener for
// the whole page, since the numbers are plain text in a few hundred places, and many of them are
// part of a sentence.
export function useFullNumbers(root: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const page = root.current;
    const over = ({ target }: MouseEvent) => {
      if (!(target instanceof HTMLElement)) {
        return;
      }
      refresh(target);
      // The browser shows the title of an element over everything inside it. So the ones around
      // this one that got a title earlier must not say what their number was back then.
      let around = target.parentElement?.closest<HTMLElement>("[data-full]");
      while (around !== null && around !== undefined) {
        refresh(around);
        around = around.parentElement?.closest<HTMLElement>("[data-full]");
      }
    };
    page?.addEventListener("mouseover", over);
    return () => page?.removeEventListener("mouseover", over);
  }, [root]);
}
