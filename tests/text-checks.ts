// What is wrong with a piece of made-up text, as a list of plain words. An empty list is good. The
// generators glue parts together, and these are the ways that glue goes wrong.

const CHECKS: readonly (readonly [string, RegExp])[] = [
  ["a value that is not there", /undefined|\[object|NaN(?!')/],
  ["two spaces", / {2}/],
  ["a space at an end", /^\s|\s$/],
  ["a blank that was not filled in", /[{}]/],
  ["a dash that the house rules forbid", /[\u2013\u2014]/],
  ["a space before a mark", /\s[.,;:!?](?!\.)/],
  // "Tea Inc., update 4" is right as it is.
  ["two marks in a row", /[,;:!?][,;:.!?]|(?<!\.)\.\.(?!\.)|(?<!Inc)\.[,;:!?]/],
  // "a" before a vowel sound. The words after the bar are the ones that start with a vowel letter
  // and a consonant sound.
  ["'a' before a vowel", /\b[Aa] (?!one\b|once\b|user|uni|use|usual|euro|ukulele)[aeiouAEIOU]\w/],
  ["'an' before a consonant", /\b[Aa]n (?!hour|honest|heir|honor)[^aeiouAEIOU\W\d]\w/],
];

export function problemsIn(text: string): string[] {
  return CHECKS.filter(([, pattern]) => pattern.test(text)).map(([what]) => `${what}: ${text}`);
}

// A sentence, or several, that ends the way one should. A closing quote or bracket may follow.
export function endsWell(text: string): boolean {
  return /[.!?]['")]?$/.test(text);
}

// The share of items that were seen before, and how many came again within `window` items.
export function repeats(items: readonly string[], window: number) {
  const seen = new Set<string>();
  let again = 0;
  let close = 0;
  items.forEach((item, index) => {
    again += seen.has(item) ? 1 : 0;
    close += items.slice(Math.max(0, index - window), index).includes(item) ? 1 : 0;
    seen.add(item);
  });
  return { share: items.length === 0 ? 0 : again / items.length, close };
}
