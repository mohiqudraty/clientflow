import "server-only";
import { DealStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export async function getPlatformAdminOverview() {
  const [orgCount, userCount, dealCount, wonRevenueAgg, organizations] =
    await Promise.all([
      prisma.organization.count({ where: { deletedAt: null } }),
      prisma.user.count(),
      prisma.deal.count({ where: { deletedAt: null } }),
      prisma.deal.aggregate({
        where: { deletedAt: null, status: DealStatus.WON },
        _sum: { value: true },
      }),
      prisma.organization.findMany({
        where: { deletedAt: null },
        include: {
          subscription: { select: { plan: true, status: true, seatLimit: true } },
          _count: {
            select: {
              memberships: true,
              customers: { where: { deletedAt: null } },
              deals: { where: { deletedAt: null } },
              workflows: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

  return {
    metrics: {
      orgCount,
      userCount,
      dealCount,
      totalWonRevenue: Number(wonRevenueAgg._sum.value ?? 0),
    },
    organizations: organizations.map((org) => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      plan: org.subscription?.plan ?? "FREE",
      status: org.subscription?.status ?? "ACTIVE",
      memberCount: org._count.memberships,
      customerCount: org._count.customers,
      dealCount: org._count.deals,
      workflowCount: org._count.workflows,
      createdAt: org.createdAt,
    })),
  };
}
