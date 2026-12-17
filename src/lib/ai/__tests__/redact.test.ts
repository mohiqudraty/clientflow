import { describe, expect, it } from "vitest";
import { redactSensitiveText } from "@/lib/ai/redact";

describe("AI PII redaction", () => {
  it("redacts emails, phone numbers, and card-length numbers", () => {
    const raw =
      "Contact clara@helioscloud.io or +1-415-555-0142. Card 4111 1111 1111 1111.";
    const redacted = redactSensitiveText(raw);

    expect(redacted).not.toContain("clara@helioscloud.io");
    expect(redacted).not.toContain("415-555-0142");
    expect(redacted).not.toContain("4111 1111 1111 1111");
    expect(redacted).toContain("[REDACTED_EMAIL]");
    expect(redacted).toContain("[REDACTED_PHONE]");
    expect(redacted).toContain("[REDACTED_NUMBER]");
  });
});
