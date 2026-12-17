import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/prisma", () => ({
  prisma: {},
}));

import {
  assertSameTenant,
  TenantIsolationError,
  tenantWhere,
} from "@/lib/db/tenant";

describe("lib/db/tenant", () => {
  it("allows records belonging to the active organization", () => {
    const customer = { id: "cust_1", organizationId: "org_a", name: "Acme" };
    expect(assertSameTenant(customer, "org_a", "Customer")).toBe(customer);
  });

  it("blocks cross-tenant record access with TenantIsolationError", () => {
    const otherOrgCustomer = { id: "cust_2", organizationId: "org_b" };
    expect(() =>
      assertSameTenant(otherOrgCustomer, "org_a", "Customer")
    ).toThrow(TenantIsolationError);
    expect(() => assertSameTenant(null, "org_a", "Customer")).toThrow(
      TenantIsolationError
    );
  });

  it("builds tenant-scoped where clauses excluding soft-deleted rows by default", () => {
    expect(tenantWhere("org_a")).toEqual({
      organizationId: "org_a",
      deletedAt: null,
    });
    expect(tenantWhere("org_a", true)).toEqual({ organizationId: "org_a" });
    expect(() => tenantWhere("")).toThrow(TenantIsolationError);
  });
});
