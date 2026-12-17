import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]),
  },
}));

import { GET } from "@/app/api/health/route";

describe("GET /api/health", () => {
  it("returns 200 with service status, database status, and integration readiness flags", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(body.service).toBe("clientflow");
    expect(["connected", "unconfigured"]).toContain(body.database);
    expect(typeof body.timestamp).toBe("string");
    expect(body.integrations).toMatchObject({
      database: expect.any(Boolean),
      auth: expect.any(Boolean),
      redis: expect.any(Boolean),
      email: expect.any(Boolean),
      stripe: expect.any(Boolean),
      ai: expect.any(Boolean),
    });
  });
});
