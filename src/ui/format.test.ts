import { describe, expect, it } from "vitest";
import { createInitialState, PLATFORM_RESOURCE_IDS, RESOURCE_IDS } from "../sim/state";
import {
  formatAmount,
  formatClock,
  formatCost,
  formatMoney,
  formatNumber,
  formatRate,
  formatResource,
  formatShare,
  formatSigned,
} from "./format";

const plain = createInitialState(1);
const formatted = createInitialState(1);
formatted.flags.numberFormatting = true;

describe("formatNumber", () => {
  it.each([
    [0, "0", "0"],
    [12.9, "12", "12"],
    [999, "999", "999"],
    [1000, "1000", "1.00K"],
    [999_999, "999999", "1.00M"],
    [1_234_567, "1234567", "1.23M"],
    [-1_234_567, "-1234567", "-1.23M"],
    [1.5e18, "1500000000000000000", "1.50e+18"],
  ])("shows %d as %s, and as %s after the research", (value, before, after) => {
    expect(formatNumber(plain, value)).toBe(before);
    expect(formatNumber(formatted, value)).toBe(after);
  });
});

describe("formatMoney", () => {
  it("shows cents only for small amounts", () => {
    expect(formatMoney(plain, 1.5)).toBe("$1.50");
    expect(formatMoney(plain, -1.5)).toBe("-$1.50");
    expect(formatMoney(plain, 1234.5)).toBe("$1234");
    expect(formatMoney(formatted, 1234.5)).toBe("$1.23K");
  });
});

describe("the other formats", () => {
  it("never rounds ideas up to a cost the player can't pay", () => {
    expect(formatResource(plain, "ideas", 7.99)).toBe("7.9");
    expect(formatResource(plain, "ideas", 8)).toBe("8.0");
  });

  it("never rounds up what the player has", () => {
    expect(formatResource(plain, "cash", 24.996)).toBe("$24.99");
    expect(formatResource(plain, "cash", 25)).toBe("$25.00");
    expect(formatResource(plain, "cash", 1.15)).toBe("$1.15");
    expect(formatResource(formatted, "code", 1_999_999)).toBe("1.99M");
    expect(formatResource(formatted, "code", 999_999)).toBe("999.99K");
    expect(formatResource(formatted, "code", 2_000_000)).toBe("2.00M");
  });

  it("shows a part of a line in small amounts", () => {
    expect(formatAmount(plain, 1)).toBe("1");
    expect(formatAmount(plain, 3.75)).toBe("3.8");
    expect(formatAmount(plain, 99.99)).toBe("100");
    expect(formatAmount(plain, 123.4)).toBe("123");
  });

  it("has a name for the cost of every resource", () => {
    for (const id of [...RESOURCE_IDS, ...PLATFORM_RESOURCE_IDS]) {
      expect(formatCost(plain, { [id]: 5 })).not.toContain("undefined");
    }
    expect(formatCost(plain, { data: 5 })).toBe("5 data");
  });

  it("lists every part of a cost", () => {
    expect(formatCost(formatted, { ideas: 150, code: 30_000 })).toBe("150 ideas + 30.00K lines");
    expect(formatCost(plain, { cash: 25 })).toBe("$25");
  });

  it("shows rates with a sign", () => {
    expect(formatRate(plain, 1.234)).toBe("+1.23/s");
    expect(formatRate(plain, -12.34, "$")).toBe("-$12.3/s");
    expect(formatRate(plain, -0.001)).toBe("+0.00/s");
    expect(formatSigned(-0.04, 1)).toBe("+0.0");
    expect(formatSigned(-0.4, 1)).toBe("-0.4");
  });

  it("shows times like a clock", () => {
    expect(formatClock(65.9)).toBe("1:05");
    expect(formatClock(3725)).toBe("1:02:05");
  });
});

describe("formatShare", () => {
  it("shows some digits that say something, however small the share is", () => {
    expect(formatShare(0)).toBe("0.00%");
    expect(formatShare(0.0000123)).toBe("0.00123%");
    expect(formatShare(0.0123)).toBe("1.23%");
    expect(formatShare(0.5)).toBe("50.0%");
  });
});
