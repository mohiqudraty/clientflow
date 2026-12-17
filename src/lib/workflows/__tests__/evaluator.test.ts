import { describe, expect, it } from "vitest";
import {
  evaluateConditionGroup,
  resolveFieldPath,
} from "@/lib/workflows/evaluator";

describe("declarative workflow condition evaluator", () => {
  const leadPayload = {
    lead: {
      id: "lead_1",
      source: "WEBSITE",
      status: "NEW",
      score: 85,
      estimatedValue: 45000,
    },
  };

  it("evaluates AND condition groups accurately", () => {
    expect(
      evaluateConditionGroup(
        {
          operator: "AND",
          rules: [
            { field: "lead.source", operator: "equals", value: "WEBSITE" },
            { field: "lead.score", operator: "gte", value: 80 },
          ],
        },
        leadPayload
      )
    ).toBe(true);

    expect(
      evaluateConditionGroup(
        {
          operator: "AND",
          rules: [
            { field: "lead.source", operator: "equals", value: "WEBSITE" },
            { field: "lead.estimatedValue", operator: "gt", value: 100000 },
          ],
        },
        leadPayload
      )
    ).toBe(false);
  });

  it("evaluates OR condition groups and 'in' operator", () => {
    expect(
      evaluateConditionGroup(
        {
          operator: "OR",
          rules: [
            { field: "lead.source", operator: "in", value: ["REFERRAL", "WEBSITE"] },
            { field: "lead.status", operator: "equals", value: "QUALIFIED" },
          ],
        },
        leadPayload
      )
    ).toBe(true);
  });

  it("returns true for empty condition rule lists", () => {
    expect(
      evaluateConditionGroup({ operator: "AND", rules: [] }, leadPayload)
    ).toBe(true);
  });

  it("blocks prototype pollution paths", () => {
    expect(resolveFieldPath(leadPayload, "__proto__.polluted")).toBeUndefined();
    expect(
      resolveFieldPath(leadPayload, "lead.constructor.name")
    ).toBeUndefined();
  });
});
