import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db/prisma";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  isPlatformAdmin: boolean;
}

export class UnauthorizedError extends Error {
  constructor(message = "Authentication required") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export const getCurrentUser = cache(
  async (): Promise<AuthenticatedUser | null> => {
    // Auth.js can generate random values while initializing a session.
    await io();
    const session = await auth();
    if (!session?.user?.id) {
      return null;
    }

    return {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      isPlatformAdmin: Boolean(session.user.isPlatformAdmin),
    };
  }
);

/**
 * Use inside Server Components to require an authenticated session.
 * Redirects unauthenticated users to /login.
 */
export async function requireAuthPage(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Use inside Server Actions and Route Handlers to require authentication.
 * Throws UnauthorizedError instead of redirecting.
 */
export async function requireAuthUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

/**
 * Resolves the best landing route for an authenticated user:
 * their first active organization workspace, or /onboarding if none exist.
 */
export async function getDefaultRedirectPath(userId: string): Promise<string> {
  const membership = await prisma.membership.findFirst({
    where: {
      userId,
      status: "ACTIVE",
      organization: { deletedAt: null },
    },
    include: {
      organization: { select: { slug: true } },
    },
    orderBy: { joinedAt: "asc" },
  });

  if (membership?.organization?.slug) {
    return `/w/${membership.organization.slug}`;
  }

  return "/onboarding";
}
