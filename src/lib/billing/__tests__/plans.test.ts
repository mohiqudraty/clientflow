import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { PLAN_CATALOG } from "@/lib/billing/plans";
import { verifyStripeSignature } from "@/lib/billing/stripe-signature";

describe("billing plans & Stripe signature verification", () => {
  it("maintains monotonic seat and workflow limits across tiers", () => {
    expect(PLAN_CATALOG.FREE.seatLimit).toBeLessThan(PLAN_CATALOG.PRO.seatLimit);
    expect(PLAN_CATALOG.PRO.seatLimit).toBeLessThan(
      PLAN_CATALOG.ENTERPRISE.seatLimit
    );
    expect(PLAN_CATALOG.FREE.workflowLimit).toBeLessThan(
      PLAN_CATALOG.PRO.workflowLimit
    );
  });

  it("verifies valid Stripe HMAC-SHA256 signatures and rejects tampered payloads", () => {
    const secret = "whsec_test_secret";
    const body = JSON.stringify({ id: "evt_1", type: "invoice.paid" });
    const ts = 1_700_000_000;
    const sig = createHmac("sha256", secret)
      .update(`${ts}.${body}`, "utf8")
      .digest("hex");

    expect(
      verifyStripeSignature(body, `t=${ts},v1=${sig}`, secret, 300, ts + 10)
    ).toBe(true);
    expect(
      verifyStripeSignature(`${body} `, `t=${ts},v1=${sig}`, secret, 300, ts + 10)
    ).toBe(false);
    expect(
      verifyStripeSignature(body, `t=${ts},v1=${sig}`, secret, 300, ts + 600)
    ).toBe(false);
  });
});
