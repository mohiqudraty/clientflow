import { NextResponse } from "next/server";
import { UnauthorizedError } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  ForbiddenError,
  requireTenantAction,
  TenantNotFoundError,
} from "@/lib/permissions/guard";

export async function GET(
  request: Request,
  context: { params: Promise<{ orgSlug: string }> }
) {
  try {
    const { orgSlug } = await context.params;
    const ctx = await requireTenantAction(orgSlug);

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim();

    if (q.length < 2) {
      return NextResponse.json({ customers: [], leads: [], deals: [] });
    }

    const [customers, leads, deals] = await Promise.all([
      prisma.customer.findMany({
        where: {
          organizationId: ctx.organizationId,
          deletedAt: null,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { company: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        select: { id: true, name: true, company: true },
        take: 5,
      }),
      prisma.lead.findMany({
        where: {
          organizationId: ctx.organizationId,
          deletedAt: null,
          OR: [
            { firstName: { contains: q, mode: "insensitive" } },
            { lastName: { contains: q, mode: "insensitive" } },
            { company: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        },
        select: { id: true, firstName: true, lastName: true, company: true },
        take: 5,
      }),
      prisma.deal.findMany({
        where: {
          organizationId: ctx.organizationId,
          deletedAt: null,
          title: { contains: q, mode: "insensitive" },
        },
        select: { id: true, title: true, status: true },
        take: 5,
      }),
    ]);

    return NextResponse.json(
      { customers, leads, deals },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (error instanceof TenantNotFoundError) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
