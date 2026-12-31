import { describe, expect, it } from "vitest";
import { fromBaseUnits, toBaseUnits } from "./route";

describe("token amount conversion", () => {
  it("converts decimal input to integer base units without floating point loss", () => {
    expect(toBaseUnits("1.000001", 6).toString()).toBe("1000001");
    expect(toBaseUnits("0.00000001", 9).toString()).toBe("10");
  });

  it("formats base units using the mint precision", () => {
    expect(fromBaseUnits(toBaseUnits("12.3456", 4), 4)).toBe("12.3456");
    expect(fromBaseUnits(toBaseUnits("0.000000001", 9), 9)).toBe("0.000000001");
  });

  it("rejects zero, negative, malformed and over-precision input", () => {
    expect(() => toBaseUnits("0", 6)).toThrow();
    expect(() => toBaseUnits("-1", 6)).toThrow();
    expect(() => toBaseUnits("abc", 6)).toThrow();
    expect(() => toBaseUnits("0.0000001", 6)).toThrow();
  });

  it("rejects invalid mint precision", () => {
    expect(() => toBaseUnits("1", -1)).toThrow();
    expect(() => toBaseUnits("1", 19)).toThrow();
  });
});
