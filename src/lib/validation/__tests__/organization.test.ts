import { describe, expect, it } from "vitest";
import { createOrganizationSchema } from "@/lib/validation/organization";

describe("createOrganizationSchema", () => {
  it("accepts valid organization input and normalizes slug", () => {
    const parsed = createOrganizationSchema.parse({
      name: "  Vanguard Systems ",
      slug: "Vanguard-Systems",
      currency: "USD",
      timezone: "America/New_York",
    });

    expect(parsed.name).toBe("Vanguard Systems");
    expect(parsed.slug).toBe("vanguard-systems");
  });

  it("rejects reserved slugs", () => {
    for (const reserved of ["admin", "api", "login", "onboarding", "w"]) {
      const result = createOrganizationSchema.safeParse({
        name: "Test Org",
        slug: reserved,
        currency: "USD",
        timezone: "UTC",
      });
      expect(result.success).toBe(false);
    }
  });

  it("rejects slugs with invalid characters or consecutive hyphens", () => {
    const result = createOrganizationSchema.safeParse({
      name: "Bad Org",
      slug: "bad--slug!",
      currency: "USD",
      timezone: "UTC",
    });
    expect(result.success).toBe(false);
  });
});
