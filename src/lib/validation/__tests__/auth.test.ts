import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/validation/auth";

describe("auth validation schemas", () => {
  it("normalizes login emails to lowercase and trims whitespace", () => {
    const parsed = loginSchema.parse({
      email: "  Admin@ClientFlow.dev ",
      password: "Password123!",
    });
    expect(parsed.email).toBe("admin@clientflow.dev");
  });

  it("rejects weak passwords during registration", () => {
    const result = registerSchema.safeParse({
      name: "Alex Mercer",
      email: "alex@acme.dev",
      password: "weak",
      confirmPassword: "weak",
    });
    expect(result.success).toBe(false);
  });

  it("rejects mismatched confirmPassword", () => {
    const result = registerSchema.safeParse({
      name: "Alex Mercer",
      email: "alex@acme.dev",
      password: "Password123!",
      confirmPassword: "Password124!",
    });
    expect(result.success).toBe(false);
  });

  it("accepts valid registration payloads", () => {
    const result = registerSchema.safeParse({
      name: "Alex Mercer",
      email: "alex@acme.dev",
      password: "Password123!",
      confirmPassword: "Password123!",
    });
    expect(result.success).toBe(true);
  });
});
