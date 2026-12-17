import { describe, expect, it } from "vitest";
import { createDealSchema, moveDealStageSchema } from "@/lib/validation/deal";

describe("deal validation schemas", () => {
  it("accepts valid deal creation payloads", () => {
    const parsed = createDealSchema.parse({
      title: "Helios Enterprise Renewal",
      value: 64000,
      pipelineId: "pipe_1",
      stageId: "stage_1",
      probability: 75,
    });
    expect(parsed.value).toBe(64000);
    expect(parsed.probability).toBe(75);
  });

  it("rejects negative deal values and out-of-range probability", () => {
    expect(
      createDealSchema.safeParse({
        title: "Bad Deal",
        value: -100,
        pipelineId: "pipe_1",
        stageId: "stage_1",
      }).success
    ).toBe(false);

    expect(
      createDealSchema.safeParse({
        title: "Bad Prob",
        value: 5000,
        pipelineId: "pipe_1",
        stageId: "stage_1",
        probability: 120,
      }).success
    ).toBe(false);
  });

  it("validates stage move payloads", () => {
    expect(
      moveDealStageSchema.safeParse({
        dealId: "deal_1",
        stageId: "stage_2",
        lostReason: "Budget frozen",
      }).success
    ).toBe(true);
  });
});
