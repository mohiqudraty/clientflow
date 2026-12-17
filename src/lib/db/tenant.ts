import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export class TenantIsolationError extends Error {
  constructor(message = "Cross-tenant access denied") {
    super(message);
    this.name = "TenantIsolationError";
  }
}

/**
 * Executes a Prisma interactive transaction with PostgreSQL transaction-local
 * tenant context (`app.current_org_id`) set via parameterized `set_config`.
 * Pairs with `prisma/sql/rls.sql` for defense-in-depth tenant isolation.
 */
export async function withTenantTransaction<T>(
  organizationId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  if (!organizationId || organizationId.trim() === "") {
    throw new TenantIsolationError("Organization ID is required for tenant transaction");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_org_id', ${organizationId}, true)`;
    return fn(tx);
  });
}

/**
 * Verifies that a loaded record belongs to the expected organization.
 * Throws TenantIsolationError if the record is missing or owned by another tenant.
 */
export function assertSameTenant<T extends { organizationId: string }>(
  record: T | null | undefined,
  organizationId: string,
  resourceName = "Resource"
): T {
  if (!record || record.organizationId !== organizationId) {
    throw new TenantIsolationError(`${resourceName} not found in active organization`);
  }
  return record;
}

/**
 * Builds a base Prisma `where` clause enforcing organization ownership and
 * excluding soft-deleted records by default.
 */
export function tenantWhere(organizationId: string, includeDeleted = false) {
  if (!organizationId || organizationId.trim() === "") {
    throw new TenantIsolationError("Organization ID is required for scoped query");
  }

  return includeDeleted
    ? { organizationId }
    : { organizationId, deletedAt: null };
}
