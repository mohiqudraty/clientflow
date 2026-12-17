import type { ConditionGroup, ConditionRule } from "@/lib/validation/workflow";

const FORBIDDEN_PATH_SEGMENTS = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/**
 * Safely resolves a dot-separated field path from an event payload.
 * Blocks prototype-chain traversal segments.
 */
export function resolveFieldPath(
  payload: Record<string, unknown>,
  path: string
): unknown {
  const segments = path.split(".").filter(Boolean);
  let current: unknown = payload;

  for (const seg of segments) {
    if (FORBIDDEN_PATH_SEGMENTS.has(seg)) {
      return undefined;
    }
    if (current === null || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[seg];
  }

  return current;
}

export function evaluateConditionRule(
  rule: ConditionRule,
  payload: Record<string, unknown>
): boolean {
  const actual = resolveFieldPath(payload, rule.field);

  switch (rule.operator) {
    case "equals":
      return (
        String(actual ?? "").toLowerCase() ===
        String(rule.value ?? "").toLowerCase()
      );
    case "not_equals":
      return (
        String(actual ?? "").toLowerCase() !==
        String(rule.value ?? "").toLowerCase()
      );
    case "contains":
      return String(actual ?? "")
        .toLowerCase()
        .includes(String(rule.value ?? "").toLowerCase());
    case "gt": {
      const a = Number(actual);
      const b = Number(rule.value);
      return !Number.isNaN(a) && !Number.isNaN(b) && a > b;
    }
    case "gte": {
      const a = Number(actual);
      const b = Number(rule.value);
      return !Number.isNaN(a) && !Number.isNaN(b) && a >= b;
    }
    case "lt": {
      const a = Number(actual);
      const b = Number(rule.value);
      return !Number.isNaN(a) && !Number.isNaN(b) && a < b;
    }
    case "in": {
      const list = Array.isArray(rule.value)
        ? rule.value
        : String(rule.value)
            .split(",")
            .map((v) => v.trim());
      return list
        .map((v) => v.toLowerCase())
        .includes(String(actual ?? "").toLowerCase());
    }
    default:
      return false;
  }
}

export function evaluateConditionGroup(
  group: ConditionGroup,
  payload: Record<string, unknown>
): boolean {
  if (!group.rules || group.rules.length === 0) {
    return true;
  }

  if (group.operator === "OR") {
    return group.rules.some((rule) => evaluateConditionRule(rule, payload));
  }

  return group.rules.every((rule) => evaluateConditionRule(rule, payload));
}
