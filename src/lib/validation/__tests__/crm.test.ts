import { describe, expect, it } from "vitest";
import {
  convertLeadSchema,
  createCustomerSchema,
  createLeadSchema,
  parseTags,
} from "@/lib/validation/crm";

describe("CRM validation schemas", () => {
  it("parses valid customer data and normalizes optional blanks", () => {
    const parsed = createCustomerSchema.parse({
      name: "Clara Jensen",
      email: "CLARA@HELIOS.IO",
      website: "https://helios.io",
      phone: "  ",
      status: "VIP",
    });

    expect(parsed.email).toBe("clara@helios.io");
    expect(parsed.phone).toBeUndefined();
    expect(parsed.status).toBe("VIP");
  });

  it("rejects invalid website URLs on customer", () => {
    const result = createCustomerSchema.safeParse({
      name: "Bad Web",
      website: "javascript:alert(1)",
      status: "ACTIVE",
    });
    expect(result.success).toBe(false);
  });

  it("validates lead score bounds and estimated value", () => {
    const valid = createLeadSchema.safeParse({
      firstName: "Marcus",
      lastName: "Chen",
      email: "marcus@vertexpay.io",
      source: "WEBSITE",
      status: "NEW",
      score: 85,
      estimatedValue: 40000,
    });
    expect(valid.success).toBe(true);

    const invalidScore = createLeadSchema.safeParse({
      firstName: "Marcus",
      lastName: "Chen",
      email: "marcus@vertexpay.io",
      source: "WEBSITE",
      status: "NEW",
      score: 150,
    });
    expect(invalidScore.success).toBe(false);
  });

  it("deduplicates and trims comma-separated tags", () => {
    expect(parseTags(" Enterprise, vip , enterprise,  ")).toEqual([
      "enterprise",
      "vip",
    ]);
  });

  it("validates lead conversion payload", () => {
    expect(
      convertLeadSchema.safeParse({
        leadId: "lead_1",
        createDeal: true,
        dealTitle: "VertexPay Annual",
        dealValue: 36000,
      }).success
    ).toBe(true);
  });
});
