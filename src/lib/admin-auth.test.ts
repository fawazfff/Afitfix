import { describe, expect, it } from "vitest";
import { createRateLimiter, safeEqual } from "./admin-auth";

describe("safeEqual", () => {
  it("matches identical strings only", () => {
    expect(safeEqual("secret", "secret")).toBe(true);
    expect(safeEqual("secret", "Secret")).toBe(false);
    expect(safeEqual("short", "a-much-longer-value")).toBe(false);
  });
  it("rejects non-string input", () => {
    expect(safeEqual(undefined, "secret")).toBe(false);
    expect(safeEqual(123, "123")).toBe(false);
  });
});

describe("createRateLimiter", () => {
  it("limits after max failures and recovers after the window", () => {
    let time = 0;
    const limiter = createRateLimiter(3, 1000, () => time);
    for (let i = 0; i < 3; i++) {
      expect(limiter.isLimited("ip")).toBe(false);
      limiter.recordFailure("ip");
    }
    expect(limiter.isLimited("ip")).toBe(true);
    expect(limiter.isLimited("other")).toBe(false);
    time = 1001;
    expect(limiter.isLimited("ip")).toBe(false);
  });
  it("reset clears the counter", () => {
    const limiter = createRateLimiter(1);
    limiter.recordFailure("ip");
    expect(limiter.isLimited("ip")).toBe(true);
    limiter.reset("ip");
    expect(limiter.isLimited("ip")).toBe(false);
  });
});
