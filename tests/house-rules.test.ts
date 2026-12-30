import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");

function filesIn(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

const read = (path: string) => readFileSync(path, "utf8");

describe("house rules", () => {
  // tsconfig.sim.json already keeps the DOM and timers out. These two are part of the language, so
  // the type checker can't.
  it("the sim uses no outside clock or randomness", () => {
    const bad = filesIn("src/sim").filter((path) => /\bMath\.random\b|\bDate\b/.test(read(path)));
    expect(bad).toEqual([]);
  });

  it("content calls people they, and says can't in one way", () => {
    const words = /\b(?:he|she|him|her|his|hers|himself|herself|cannot|can not)\b/i;
    const bad = filesIn("src/sim/content")
      .flatMap((path) => read(path).split("\n"))
      .filter((line) => words.test(line));
    expect(bad).toEqual([]);
  });

  it("there are no em dashes", () => {
    const paths = [
      ...["src", "tools", "tests"].flatMap(filesIn),
      ...["CLAUDE.md", "index.html"].map((name) => join(ROOT, name)),
    ];
    expect(paths.filter((path) => read(path).includes("\u2014"))).toEqual([]);
  });
});
