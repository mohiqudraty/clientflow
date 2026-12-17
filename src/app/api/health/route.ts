import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getIntegrationReadiness, getServerEnv } from "@/lib/env";

export async function GET() {
  const env = getServerEnv();
  const integrations = getIntegrationReadiness();

  let databaseStatus: "connected" | "unconfigured" | "error" = "unconfigured";

  if (integrations.database) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      databaseStatus = "connected";
    } catch {
      databaseStatus = "error";
    }
  }

  return NextResponse.json(
    {
      status: databaseStatus === "error" ? "degraded" : "ok",
      service: "clientflow",
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
      database: databaseStatus,
      integrations,
    },
    {
      status: databaseStatus === "error" ? 503 : 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
