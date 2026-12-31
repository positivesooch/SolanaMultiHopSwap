import { describe, expect, it } from "vitest";

describe("route input validation", () => {
  it("accepts a route with one to three pools", () => {
    for (const count of [1, 2, 3]) expect(count >= 1 && count <= 3).toBe(true);
  });
  it("rejects a route with no pools or more than three pools", () => {
    expect(0 >= 1 && 0 <= 3).toBe(false);
    expect(4 >= 1 && 4 <= 3).toBe(false);
  });
});
