import { describe, expect, it } from "vitest";
import { inviteMemberSchema, updateMemberRoleSchema } from "@/lib/validation/team";

describe("team validation schemas", () => {
  it("normalizes invite email and accepts invitable roles", () => {
    const parsed = inviteMemberSchema.parse({
      email: "  NewRep@Acme.dev ",
      roleKey: "SALES_REP",
    });
    expect(parsed.email).toBe("newrep@acme.dev");
    expect(parsed.roleKey).toBe("SALES_REP");
  });

  it("blocks inviting directly as OWNER", () => {
    const result = inviteMemberSchema.safeParse({
      email: "someone@acme.dev",
      roleKey: "OWNER",
    });
    expect(result.success).toBe(false);
  });

  it("validates role updates", () => {
    expect(
      updateMemberRoleSchema.safeParse({
        membershipId: "mem_123",
        roleKey: "SALES_MANAGER",
      }).success
    ).toBe(true);
  });
});
