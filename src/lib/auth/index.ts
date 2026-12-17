import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/lib/auth/config";
import { prisma } from "@/lib/db/prisma";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { loginSchema } from "@/lib/validation/auth";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const limit = checkRateLimit(`auth:login:${email}`, 10, 15 * 60 * 1000);
        if (!limit.allowed) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            name: true,
            passwordHash: true,
            isPlatformAdmin: true,
          },
        });

        if (!user || !user.passwordHash) {
          return null;
        }

        const validPassword = await bcrypt.compare(password, user.passwordHash);
        if (!validPassword) {
          await prisma.auditLog.create({
            data: {
              actorId: user.id,
              action: "AUTH_LOGIN_FAILED",
              resourceType: "User",
              resourceId: user.id,
              metadata: { reason: "invalid_password" },
            },
          });
          return null;
        }

        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: "AUTH_LOGIN_SUCCESS",
            resourceType: "User",
            resourceId: user.id,
          },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          isPlatformAdmin: user.isPlatformAdmin,
        };
      },
    }),
  ],
});
