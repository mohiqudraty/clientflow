import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  resetRateLimitStore,
} from "@/lib/security/rate-limit";

describe("sliding-window rate limiter", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("allows requests within the limit and blocks once exceeded", () => {
    const t0 = 1_000_000;
    expect(checkRateLimit("login:test@acme.dev", 2, 60_000, t0).allowed).toBe(true);
    expect(checkRateLimit("login:test@acme.dev", 2, 60_000, t0 + 1_000).allowed).toBe(true);

    const blocked = checkRateLimit("login:test@acme.dev", 2, 60_000, t0 + 2_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("recovers after the sliding window expires", () => {
    const t0 = 1_000_000;
    checkRateLimit("login:test@acme.dev", 1, 10_000, t0);
    expect(checkRateLimit("login:test@acme.dev", 1, 10_000, t0 + 5_000).allowed).toBe(false);
    expect(checkRateLimit("login:test@acme.dev", 1, 10_000, t0 + 11_000).allowed).toBe(true);
  });
});
