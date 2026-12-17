import { describe, expect, it } from "vitest";
import {
  PERMISSION_CATALOG,
  PERMISSIONS,
  ROLE_PERMISSION_MATRIX,
} from "@/lib/permissions/constants";

describe("RBAC permission matrix invariants", () => {
  it("gives OWNER every defined permission", () => {
    expect(ROLE_PERMISSION_MATRIX.OWNER.length).toBe(PERMISSION_CATALOG.length);
  });

  it("restricts org deletion and billing management exclusively to OWNER", () => {
    expect(ROLE_PERMISSION_MATRIX.ADMIN).not.toContain(PERMISSIONS.ORG_DELETE);
    expect(ROLE_PERMISSION_MATRIX.ADMIN).not.toContain(PERMISSIONS.BILLING_MANAGE);
    expect(ROLE_PERMISSION_MATRIX.SALES_MANAGER).not.toContain(PERMISSIONS.BILLING_READ);
  });

  it("prevents MEMBER from deleting CRM records or editing workflows", () => {
    expect(ROLE_PERMISSION_MATRIX.MEMBER).not.toContain(PERMISSIONS.CUSTOMERS_DELETE);
    expect(ROLE_PERMISSION_MATRIX.MEMBER).not.toContain(PERMISSIONS.DEALS_DELETE);
    expect(ROLE_PERMISSION_MATRIX.MEMBER).not.toContain(PERMISSIONS.WORKFLOWS_WRITE);
  });
});
