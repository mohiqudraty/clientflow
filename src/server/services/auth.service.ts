import "server-only";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { checkRateLimit } from "@/lib/security/rate-limit";

export class AuthConflictError extends Error {
  constructor(message = "An account with this email already exists") {
    super(message);
    this.name = "AuthConflictError";
  }
}

export class RateLimitExceededError extends Error {
  constructor(message = "Too many attempts. Please try again later.") {
    super(message);
    this.name = "RateLimitExceededError";
  }
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}) {
  const email = input.email.trim().toLowerCase();

  const limit = checkRateLimit(`auth:register:${email}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) {
    throw new RateLimitExceededError();
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new AuthConflictError();
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: input.name.trim(),
        email,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        name: true,
        isPlatformAdmin: true,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: created.id,
        action: "USER_REGISTERED",
        resourceType: "User",
        resourceId: created.id,
        metadata: { email: created.email },
      },
    });

    return created;
  });

  return user;
}
