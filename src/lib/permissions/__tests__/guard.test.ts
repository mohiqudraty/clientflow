import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ notFound: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({
  requireAuthPage: vi.fn(),
  requireAuthUser: vi.fn(),
}));
vi.mock("@/lib/db/prisma", () => ({ prisma: {} }));

import { PERMISSIONS } from "@/lib/permissions/constants";
import {
  assertPermission,
  ForbiddenError,
  hasPermission,
} from "@/lib/permissions/guard";

describe("RBAC permission guard helpers", () => {
  it("returns true when permission is present and false otherwise", () => {
    const ctx = {
      permissions: new Set<string>([
        PERMISSIONS.CUSTOMERS_READ,
        PERMISSIONS.DEALS_CREATE,
      ]),
    };

    expect(hasPermission(ctx, PERMISSIONS.CUSTOMERS_READ)).toBe(true);
    expect(hasPermission(ctx, PERMISSIONS.BILLING_MANAGE)).toBe(false);
  });

  it("throws ForbiddenError when assertPermission fails", () => {
    const ctx = { permissions: new Set<string>([PERMISSIONS.CUSTOMERS_READ]) };
    expect(() => assertPermission(ctx, PERMISSIONS.CUSTOMERS_READ)).not.toThrow();
    expect(() => assertPermission(ctx, PERMISSIONS.ORG_DELETE)).toThrow(
      ForbiddenError
    );
  });
});
