import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { requireAuthPage, requireAuthUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import type { PermissionKey } from "@/lib/permissions/constants";
import type { RoleKey, TenantContext } from "@/types";

export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to perform this action") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class TenantNotFoundError extends Error {
  constructor(message = "Workspace not found") {
    super(message);
    this.name = "TenantNotFoundError";
  }
}

export function hasPermission(
  ctx: Pick<TenantContext, "permissions">,
  permission: PermissionKey
): boolean {
  return ctx.permissions.has(permission);
}

export function assertPermission(
  ctx: Pick<TenantContext, "permissions">,
  permission: PermissionKey
): void {
  if (!hasPermission(ctx, permission)) {
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }
}

/**
 * Single joined query + React `cache()` deduplication across Layout & Page
 * within the same request — eliminates redundant Neon round-trips.
 */
const loadTenantContextCached = cache(
  async (
    userId: string,
    userEmail: string,
    isPlatformAdmin: boolean,
    orgSlug: string
  ): Promise<TenantContext | null> => {
    const membership = await prisma.membership.findFirst({
      where: {
        userId,
        status: "ACTIVE",
        organization: {
          slug: orgSlug,
          deletedAt: null,
        },
      },
      select: {
        id: true,
        organization: {
          select: { id: true, slug: true },
        },
        role: {
          select: {
            key: true,
            permissions: {
              select: {
                permission: { select: { key: true } },
              },
            },
          },
        },
      },
    });

    if (!membership) {
      return null;
    }

    const permissions = new Set(
      membership.role.permissions.map((rp) => rp.permission.key)
    );

    return {
      userId,
      userEmail,
      isPlatformAdmin,
      organizationId: membership.organization.id,
      organizationSlug: membership.organization.slug,
      membershipId: membership.id,
      role: membership.role.key as RoleKey,
      permissions,
    };
  }
);

function loadTenantContext(
  user: { id: string; email: string; isPlatformAdmin: boolean },
  orgSlug: string
): Promise<TenantContext | null> {
  return loadTenantContextCached(
    user.id,
    user.email,
    user.isPlatformAdmin,
    orgSlug
  );
}

/**
 * Use inside workspace Server Components (/w/[orgSlug]/...).
 * Redirects unauthenticated users to /login; returns 404 if org does not exist
 * or user is not an active member (prevents cross-tenant slug enumeration).
 */
export async function requireTenantPage(
  orgSlug: string,
  requiredPermission?: PermissionKey
): Promise<TenantContext> {
  const user = await requireAuthPage();
  const ctx = await loadTenantContext(user, orgSlug);

  if (!ctx) {
    notFound();
  }

  if (requiredPermission && !hasPermission(ctx, requiredPermission)) {
    notFound();
  }

  return ctx;
}

/**
 * Use inside Server Actions and Route Handlers to enforce authentication,
 * active organization membership, and optional RBAC permission.
 */
export async function requireTenantAction(
  orgSlug: string,
  requiredPermission?: PermissionKey
): Promise<TenantContext> {
  const user = await requireAuthUser();
  const ctx = await loadTenantContext(user, orgSlug);

  if (!ctx) {
    throw new TenantNotFoundError();
  }

  if (requiredPermission) {
    assertPermission(ctx, requiredPermission);
  }

  return ctx;
}

export async function listUserOrganizations(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: {
      userId,
      status: "ACTIVE",
      organization: { deletedAt: null },
    },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          currency: true,
          subscription: { select: { plan: true } },
        },
      },
      role: { select: { key: true, name: true } },
    },
    orderBy: { joinedAt: "asc" },
  });

  return memberships.map((m) => ({
    id: m.organization.id,
    name: m.organization.name,
    slug: m.organization.slug,
    currency: m.organization.currency,
    plan: m.organization.subscription?.plan ?? "FREE",
    roleKey: m.role.key as RoleKey,
    roleName: m.role.name,
  }));
}
