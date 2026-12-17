// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({
  requireAuthPage: vi.fn(),
  requireAuthUser: vi.fn(),
}));
vi.mock("next/navigation", () => ({ notFound: vi.fn() }));

import { prisma } from "@/lib/db/prisma";
import { PERMISSION_CATALOG } from "@/lib/permissions/constants";
import {
  CrmEntityError,
  deleteCustomer,
  getCustomerById,
} from "@/server/services/customer.service";
import {
  createDeal,
  getDealById,
  moveDealToStage,
} from "@/server/services/deal.service";
import type { TenantContext } from "@/types";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)(
  "Multi-Tenant Isolation Integration Suite (Acme vs. Northstar)",
  () => {
    let acmeCtx: TenantContext;
    let acmePipelineId: string;
    let acmeStageId: string;
    let northstarCustomerId: string;
    let northstarDealId: string;

    beforeAll(async () => {
      const [acmeOrg, northstarOrg, adminUser] = await Promise.all([
        prisma.organization.findUnique({ where: { slug: "acme-revenue" } }),
        prisma.organization.findUnique({ where: { slug: "northstar-labs" } }),
        prisma.user.findUnique({ where: { email: "admin@clientflow.dev" } }),
      ]);

      if (!acmeOrg || !northstarOrg || !adminUser) {
        throw new Error(
          "Seeded organizations (acme-revenue, northstar-labs) are required for isolation tests."
        );
      }

      const [acmePipeline, northstarCustomer, northstarDeal] = await Promise.all([
        prisma.pipeline.findFirst({
          where: { organizationId: acmeOrg.id },
          include: { stages: { orderBy: { position: "asc" }, take: 1 } },
        }),
        prisma.customer.findFirst({
          where: { organizationId: northstarOrg.id, deletedAt: null },
        }),
        prisma.deal.findFirst({
          where: { organizationId: northstarOrg.id, deletedAt: null },
        }),
      ]);

      if (!acmePipeline?.stages[0] || !northstarCustomer || !northstarDeal) {
        throw new Error("Seeded pipeline/customer/deal records missing.");
      }

      acmePipelineId = acmePipeline.id;
      acmeStageId = acmePipeline.stages[0].id;
      northstarCustomerId = northstarCustomer.id;
      northstarDealId = northstarDeal.id;

      acmeCtx = {
        userId: adminUser.id,
        userEmail: adminUser.email,
        isPlatformAdmin: true,
        organizationId: acmeOrg.id,
        organizationSlug: acmeOrg.slug,
        membershipId: "test-membership",
        role: "OWNER",
        permissions: new Set(PERMISSION_CATALOG.map((p) => p.key)),
      };
    });

    afterAll(async () => {
      await prisma.$disconnect();
    });

    it("blocks Org A from reading Org B's customer by ID", async () => {
      const result = await getCustomerById(acmeCtx, northstarCustomerId);
      expect(result).toBeNull();
    });

    it("blocks Org A from deleting Org B's customer", async () => {
      await expect(
        deleteCustomer(acmeCtx, northstarCustomerId)
      ).rejects.toThrow(CrmEntityError);
    });

    it("blocks Org A from reading Org B's deal by ID", async () => {
      const result = await getDealById(acmeCtx, northstarDealId);
      expect(result).toBeNull();
    });

    it("blocks Org A from moving Org B's deal into Org A's stage", async () => {
      await expect(
        moveDealToStage(acmeCtx, {
          dealId: northstarDealId,
          stageId: acmeStageId,
        })
      ).rejects.toThrow(CrmEntityError);
    });

    it("blocks Org A from creating a deal linked to Org B's customer (cross-tenant FK injection)", async () => {
      await expect(
        createDeal(acmeCtx, {
          title: "Attempted Cross-Tenant Link",
          value: 50000,
          pipelineId: acmePipelineId,
          stageId: acmeStageId,
          customerId: northstarCustomerId,
        })
      ).rejects.toThrow(CrmEntityError);
    });
  }
);
