import { describe, expect, it } from "vitest";
import {
  generateInviteToken,
  hashInviteToken,
} from "@/lib/security/tokens";

describe("invite token hashing", () => {
  it("generates unique 64-char hex tokens and deterministic SHA-256 hashes", () => {
    const first = generateInviteToken();
    const second = generateInviteToken();

    expect(first.rawToken).toHaveLength(64);
    expect(first.tokenHash).toHaveLength(64);
    expect(first.rawToken).not.toBe(first.tokenHash);
    expect(first.rawToken).not.toBe(second.rawToken);
    expect(hashInviteToken(first.rawToken)).toBe(first.tokenHash);
  });
});
