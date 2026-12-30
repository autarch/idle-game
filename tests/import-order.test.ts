import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { BOT_TIMEOUT } from "./helpers";

const SIM = join(import.meta.dirname, "../src/sim");

const modules = readdirSync(SIM, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith(".ts") && !path.endsWith(".test.ts"))
  .toSorted();

// The tables in content/ are built while the files load. With a circle of imports, some of them are
// not there yet when they are needed, and if that crashes depends on which file comes first.
it("every file in the sim can be imported first", { timeout: BOT_TIMEOUT }, async () => {
  expect(modules).toContain("save.ts");
  const broken: string[] = [];
  for (const path of modules) {
    vi.resetModules();
    try {
      await import(join(SIM, path));
    } catch (error) {
      broken.push(`${path}: ${error}`);
    }
  }
  expect(broken).toEqual([]);
});
