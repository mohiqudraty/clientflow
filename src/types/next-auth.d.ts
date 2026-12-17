import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    isPlatformAdmin?: boolean;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      isPlatformAdmin: boolean;
    } & DefaultSession["user"];
  }
}
