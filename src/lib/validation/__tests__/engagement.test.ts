import { describe, expect, it } from "vitest";
import {
  createNoteSchema,
  createTaskSchema,
  logActivitySchema,
} from "@/lib/validation/engagement";

describe("engagement validation schemas", () => {
  it("validates task creation payloads", () => {
    const parsed = createTaskSchema.parse({
      title: "Send enterprise MSA",
      priority: "HIGH",
      dueDate: "2026-12-20",
      dealId: "deal_1",
    });
    expect(parsed.priority).toBe("HIGH");
    expect(parsed.dealId).toBe("deal_1");
  });

  it("rejects empty notes", () => {
    expect(createNoteSchema.safeParse({ content: "   " }).success).toBe(false);
    expect(
      createNoteSchema.safeParse({
        content: "Procurement approved budget.",
        customerId: "cust_1",
      }).success
    ).toBe(true);
  });

  it("restricts manual activities to CALL, EMAIL, or MEETING", () => {
    expect(
      logActivitySchema.safeParse({
        type: "CALL",
        title: "Discovery call with CTO",
      }).success
    ).toBe(true);
    expect(
      logActivitySchema.safeParse({
        type: "DEAL_WON",
        title: "Should fail",
      }).success
    ).toBe(false);
  });
});
