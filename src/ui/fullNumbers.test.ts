import { describe, expect, it } from "vitest";
import { createInitialState } from "../sim/state";
import { formatMoney, formatNumber, formatShort } from "./format";
import { fullNumbers, shortNumbers } from "./fullNumbers";

describe("a short number, written out", () => {
  it("has every digit that the page shows, and a name", () => {
    expect(fullNumbers("6.40e+16")).toBe("6.40e+16 is 64,000,000,000,000,000 (64 quadrillion)");
    expect(fullNumbers("1.23e+15")).toBe("1.23e+15 is 1,230,000,000,000,000 (1.23 quadrillion)");
    expect(fullNumbers("9.99e+17")).toBe("9.99e+17 is 999,000,000,000,000,000 (999 quadrillion)");
    expect(fullNumbers("1.00e+18")).toBe("1.00e+18 is 1,000,000,000,000,000,000 (1 quintillion)");
    // At low resolution, and with no digits after the point at all.
    expect(fullNumbers("6.4e+16")).toBe("6.4e+16 is 64,000,000,000,000,000 (64 quadrillion)");
    expect(fullNumbers("7e+21")).toBe("7e+21 is 7,000,000,000,000,000,000,000 (7 sextillion)");
  });

  it("keeps the dollar sign and the minus", () => {
    expect(fullNumbers("$2.50e+15")).toBe("$2.50e+15 is $2,500,000,000,000,000 (2.5 quadrillion)");
    expect(fullNumbers("-$2.50e+15")).toContain(" is -$2,500,000,000,000,000 ");
    expect(fullNumbers("-2.50e+15")).toContain(" is -2,500,000,000,000,000 ");
    // A rate has a plus that the full number does not need.
    expect(fullNumbers("+2.50e+15/s")).toBe("2.50e+15 is 2,500,000,000,000,000 (2.5 quadrillion)");
  });

  it("finds each one in a sentence, once", () => {
    expect(fullNumbers("1.0B play. 6.40e+16 cycles so far, of 1.20e+17. Yes, 6.40e+16.")).toBe(
      "6.40e+16 is 64,000,000,000,000,000 (64 quadrillion)\n" +
        "1.20e+17 is 120,000,000,000,000,000 (120 quadrillion)",
    );
  });

  it("says nothing about text with no such number", () => {
    for (const text of ["", "36T cycles a second", "1.5 times", "version 2e", "3.5e-7", "$12.50"]) {
      expect(fullNumbers(text), text).toBe("");
    }
  });

  it("has no name past the last one, and gives up on a number that nobody could read", () => {
    expect(fullNumbers("1.00e+36")).toBe(`1.00e+36 is 1${",000".repeat(12)}`);
    expect(fullNumbers("1.00e+400")).toBe("");
  });

  it("reads what the formatters write", () => {
    const state = createInitialState(1);
    state.flags.numberFormatting = true;
    for (const value of [1e15, 6.4e16, 3.94e16, 9.999e17, 1.5e21, 2e27]) {
      const digits = Math.round(Math.log10(value)) + 1;
      for (const text of [
        formatNumber(state, value),
        formatMoney(state, value),
        formatShort(value),
      ]) {
        const full = fullNumbers(text);
        expect(full, text).toContain(`${text} is `);
        // As long as the number it stands for, give or take the digit that rounding adds.
        const zeros = full.split(" is ")[1]?.split(" (")[0]?.replace(/[$,]/g, "") ?? "";
        expect(Math.abs(zeros.length - digits), text).toBeLessThanOrEqual(1);
        expect(Number(zeros) / value, text).toBeCloseTo(1, 1);
      }
    }
    // The last number with a suffix has nothing to write out.
    expect(fullNumbers(formatNumber(state, 9.9e14))).toBe("");
    state.flags.lowResolution = true;
    expect(fullNumbers(formatNumber(state, 6.4e16))).toContain("64,000,000,000,000,000");
  });
});

describe("where the short numbers are", () => {
  it("marks each number and nothing around it", () => {
    const text = "There are 1.4e+51 studios like it, and $2.50e+15 in the bank. 36T is not one.";
    const found = shortNumbers(text);
    expect(found.map(({ start, end }) => text.slice(start, end))).toEqual(["1.4e+51", "$2.50e+15"]);
    expect(found[1]?.full).toBe("$2.50e+15 is $2,500,000,000,000,000 (2.5 quadrillion)");
    // The plus of a rate and the "/s" after it are not part of the number.
    const rate = "+2.50e+15/s";
    expect(shortNumbers(rate).map(({ start, end }) => rate.slice(start, end))).toEqual([
      "2.50e+15",
    ]);
  });

  it("marks the same number twice if it is there twice", () => {
    expect(shortNumbers("6.40e+16 of 6.40e+16")).toHaveLength(2);
  });

  it("takes the sign from the piece of text in front", () => {
    // The page can have a dollar sign and its number as two pieces of text.
    expect(shortNumbers("2.50e+15", "It costs $")[0]?.full).toContain("$2.50e+15 is $2,500,");
    expect(shortNumbers("2.50e+15", "-")[0]?.full).toContain("-2.50e+15 is -2,500,");
    expect(shortNumbers("2.50e+15 and 1.00e+15", "$").map(({ full }) => full[0])).toEqual([
      "$",
      "1",
    ]);
    // Words in front are not a sign, and neither is a second dollar sign.
    expect(shortNumbers("2.50e+15", "about ")[0]?.full).toMatch(/^2\.50e\+15 is 2,500,/);
    expect(shortNumbers("$2.50e+15", "$")[0]?.full).toMatch(/^\$2\.50e\+15 is \$2,500,/);
  });

  it("marks nothing that it could not write out", () => {
    expect(shortNumbers("1.00e+400 and 3.5e-7")).toEqual([]);
  });
});
