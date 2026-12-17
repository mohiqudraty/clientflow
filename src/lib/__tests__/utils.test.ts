import { describe, expect, it, vi } from "vitest";
import { cn, formatCurrency, formatDate, getInitials, slugify } from "@/lib/utils";

describe("lib/utils", () => {
  it("merges tailwind classes cleanly with cn()", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });

  it("formats currency amounts with defaults", () => {
    expect(formatCurrency(12500)).toBe("$12,500");
  });

  it("formats dates consistently when the browser is ahead of UTC", () => {
    vi.stubEnv("TZ", "Asia/Dhaka");
    try {
      const date = "2026-12-16T22:30:00.000Z";
      expect(formatDate(date)).toBe("Dec 16, 2026");
      expect(formatDate(date, { timeZone: "Asia/Dhaka", day: "numeric" })).toBe("17");
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("generates clean organization slugs", () => {
    expect(slugify("Acme Corp & Partners!")).toBe("acme-corp-partners");
    expect(slugify("  Northstar   Sales  ")).toBe("northstar-sales");
  });

  it("extracts initials from full names", () => {
    expect(getInitials("Sarah Jenkins")).toBe("SJ");
    expect(getInitials("Ada")).toBe("AD");
    expect(getInitials("   ")).toBe("?");
  });
});
