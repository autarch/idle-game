import { describe, expect, test } from "vitest";
import { TOAST_SECONDS, TOASTS_AT_ONCE, toastsAt } from "./toasts";

const four = ["a", "b", "c", "d"].map((id) => ({ id, at: 100 }));

describe("the toast queue", () => {
  test("shows no more than two at once", () => {
    expect(TOASTS_AT_ONCE).toBe(2);
    expect(toastsAt(four, 100)).toEqual(["a", "b"]);
  });

  test("gives the rest their turn, for the full time", () => {
    expect(toastsAt(four, 100 + TOAST_SECONDS)).toEqual(["c", "d"]);
    expect(toastsAt(four, 100 + 2 * TOAST_SECONDS - 0.1)).toEqual(["c", "d"]);
    expect(toastsAt(four, 100 + 2 * TOAST_SECONDS)).toEqual([]);
  });

  test("a new one takes a free place and leaves the other where it is", () => {
    const earned = [
      { id: "late", at: 104 },
      { id: "first", at: 100 },
      { id: "second", at: 101 },
    ];
    expect(toastsAt(earned, 105)).toEqual(["first", "second"]);
    expect(toastsAt(earned, 106.5)).toEqual(["second", "late"]);
  });

  test("does not show one before it is earned, or one from long ago", () => {
    expect(toastsAt([{ id: "a", at: 100 }], 99)).toEqual([]);
    expect(toastsAt([{ id: "a", at: 100 }], 500)).toEqual([]);
  });
});
