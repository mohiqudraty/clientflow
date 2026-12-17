import {
  ActivityType,
  CustomerStatus,
  DealStatus,
  InvoiceStatus,
  LeadSource,
  LeadStatus,
  PrismaClient,
  RoleKey,
  SubscriptionPlan,
  SubscriptionStatus,
  TaskPriority,
  TaskStatus,
  WorkflowEventType,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  PERMISSION_CATALOG,
  ROLE_DISPLAY_META,
  ROLE_PERMISSION_MATRIX,
} from "../src/lib/permissions/constants";

const prisma = new PrismaClient();

const DEFAULT_STAGES = [
  { name: "Qualification", position: 0, defaultProbability: 15, color: "#64748b", isWon: false, isLost: false },
  { name: "Discovery", position: 1, defaultProbability: 35, color: "#3b82f6", isWon: false, isLost: false },
  { name: "Proposal", position: 2, defaultProbability: 60, color: "#6366f1", isWon: false, isLost: false },
  { name: "Negotiation", position: 3, defaultProbability: 80, color: "#f59e0b", isWon: false, isLost: false },
  { name: "Closed Won", position: 4, defaultProbability: 100, color: "#10b981", isWon: true, isLost: false },
  { name: "Closed Lost", position: 5, defaultProbability: 0, color: "#ef4444", isWon: false, isLost: true },
] as const;

async function seedOrganizationRoles(
  organizationId: string,
  permissionMap: Map<string, string>
) {
  const roleMap = new Map<RoleKey, string>();

  for (const roleKey of Object.keys(ROLE_PERMISSION_MATRIX) as RoleKey[]) {
    const meta = ROLE_DISPLAY_META[roleKey];
    const role = await prisma.role.upsert({
      where: {
        organizationId_key: {
          organizationId,
          key: roleKey,
        },
      },
      update: {
        name: meta.name,
        description: meta.description,
      },
      create: {
        organizationId,
        key: roleKey,
        name: meta.name,
        description: meta.description,
        isSystem: true,
      },
    });

    roleMap.set(roleKey, role.id);

    const permKeys = ROLE_PERMISSION_MATRIX[roleKey];
    for (const permKey of permKeys) {
      const permissionId = permissionMap.get(permKey);
      if (!permissionId) continue;

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId,
          },
        },
        update: {},
        create: {
          roleId: role.id,
          permissionId,
        },
      });
    }
  }

  return roleMap;
}

async function seedDefaultPipeline(organizationId: string, name = "Standard B2B Sales") {
  const pipeline = await prisma.pipeline.upsert({
    where: {
      organizationId_name: {
        organizationId,
        name,
      },
    },
    update: { isDefault: true },
    create: {
      organizationId,
      name,
      description: "Primary outbound and inbound B2B sales pipeline",
      isDefault: true,
    },
  });

  const stages = [];
  for (const stage of DEFAULT_STAGES) {
    const record = await prisma.pipelineStage.upsert({
      where: {
        pipelineId_position: {
          pipelineId: pipeline.id,
          position: stage.position,
        },
      },
      update: {
        name: stage.name,
        defaultProbability: stage.defaultProbability,
        color: stage.color,
        isWon: stage.isWon,
        isLost: stage.isLost,
      },
      create: {
        organizationId,
        pipelineId: pipeline.id,
        ...stage,
      },
    });
    stages.push(record);
  }

  return { pipeline, stages };
}

async function main() {
  console.log("Seeding ClientFlow database...");

  // 1. Seed canonical permissions
  const permissionMap = new Map<string, string>();
  for (const perm of PERMISSION_CATALOG) {
    const record = await prisma.permission.upsert({
      where: { key: perm.key },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
    permissionMap.set(perm.key, record.id);
  }

  // 2. Seed demo users (all use Password123! for local/demo login)
  const passwordHash = await bcrypt.hash("Password123!", 12);

  const [platformAdmin, acmeManager, acmeRep, northstarOwner, northstarRep] =
    await Promise.all([
      prisma.user.upsert({
        where: { email: "admin@clientflow.dev" },
        update: { name: "Alex Mercer", isPlatformAdmin: true },
        create: {
          email: "admin@clientflow.dev",
          name: "Alex Mercer",
          passwordHash,
          isPlatformAdmin: true,
        },
      }),
      prisma.user.upsert({
        where: { email: "manager@acme.dev" },
        update: { name: "Maya Lin" },
        create: {
          email: "manager@acme.dev",
          name: "Maya Lin",
          passwordHash,
        },
      }),
      prisma.user.upsert({
        where: { email: "rep@acme.dev" },
        update: { name: "Jordan Brooks" },
        create: {
          email: "rep@acme.dev",
          name: "Jordan Brooks",
          passwordHash,
        },
      }),
      prisma.user.upsert({
        where: { email: "owner@northstar.dev" },
        update: { name: "Elena Vance" },
        create: {
          email: "owner@northstar.dev",
          name: "Elena Vance",
          passwordHash,
        },
      }),
      prisma.user.upsert({
        where: { email: "rep@northstar.dev" },
        update: { name: "Samir Patel" },
        create: {
          email: "rep@northstar.dev",
          name: "Samir Patel",
          passwordHash,
        },
      }),
    ]);

  // 3. Seed Organization A: Acme Revenue (PRO)
  const acmeOrg = await prisma.organization.upsert({
    where: { slug: "acme-revenue" },
    update: { name: "Acme Revenue", currency: "USD", timezone: "America/New_York" },
    create: {
      name: "Acme Revenue",
      slug: "acme-revenue",
      currency: "USD",
      timezone: "America/New_York",
      settings: { defaultDealCurrency: "USD", staleDealDays: 14 },
    },
  });

  const acmeRoles = await seedOrganizationRoles(acmeOrg.id, permissionMap);
  const acmePipeline = await seedDefaultPipeline(acmeOrg.id);

  await Promise.all([
    prisma.membership.upsert({
      where: { userId_organizationId: { userId: platformAdmin.id, organizationId: acmeOrg.id } },
      update: { roleId: acmeRoles.get("OWNER")! },
      create: {
        userId: platformAdmin.id,
        organizationId: acmeOrg.id,
        roleId: acmeRoles.get("OWNER")!,
      },
    }),
    prisma.membership.upsert({
      where: { userId_organizationId: { userId: acmeManager.id, organizationId: acmeOrg.id } },
      update: { roleId: acmeRoles.get("SALES_MANAGER")! },
      create: {
        userId: acmeManager.id,
        organizationId: acmeOrg.id,
        roleId: acmeRoles.get("SALES_MANAGER")!,
      },
    }),
    prisma.membership.upsert({
      where: { userId_organizationId: { userId: acmeRep.id, organizationId: acmeOrg.id } },
      update: { roleId: acmeRoles.get("SALES_REP")! },
      create: {
        userId: acmeRep.id,
        organizationId: acmeOrg.id,
        roleId: acmeRoles.get("SALES_REP")!,
      },
    }),
  ]);

  const acmeSubscription = await prisma.subscription.upsert({
    where: { organizationId: acmeOrg.id },
    update: { plan: SubscriptionPlan.PRO, status: SubscriptionStatus.ACTIVE, seatLimit: 25, workflowLimit: 25 },
    create: {
      organizationId: acmeOrg.id,
      plan: SubscriptionPlan.PRO,
      status: SubscriptionStatus.ACTIVE,
      provider: "MANUAL",
      seatLimit: 25,
      workflowLimit: 25,
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  const existingAcmeInvoice = await prisma.invoice.findFirst({
    where: { organizationId: acmeOrg.id },
  });
  if (!existingAcmeInvoice) {
    await prisma.invoice.create({
      data: {
        organizationId: acmeOrg.id,
        subscriptionId: acmeSubscription.id,
        amountCents: 7900,
        currency: "USD",
        status: InvoiceStatus.PAID,
        description: "ClientFlow Pro Plan — Monthly",
        paidAt: new Date(),
      },
    });
  }

  // Seed Acme CRM records only if none exist yet (idempotent)
  const existingAcmeCustomers = await prisma.customer.count({
    where: { organizationId: acmeOrg.id },
  });

  if (existingAcmeCustomers === 0) {
    const [helios, meridian, cobalt] = await Promise.all([
      prisma.customer.create({
        data: {
          organizationId: acmeOrg.id,
          name: "Clara Jensen",
          email: "clara@helioscloud.io",
          phone: "+1-415-555-0142",
          company: "Helios Cloud",
          website: "https://helioscloud.io",
          industry: "Cloud Infrastructure",
          status: CustomerStatus.VIP,
          ownerId: acmeRep.id,
          tags: ["enterprise", "annual"],
        },
      }),
      prisma.customer.create({
        data: {
          organizationId: acmeOrg.id,
          name: "David Okafor",
          email: "david@meridianhealth.org",
          phone: "+1-212-555-0198",
          company: "Meridian Health",
          website: "https://meridianhealth.org",
          industry: "Healthcare SaaS",
          status: CustomerStatus.ACTIVE,
          ownerId: acmeManager.id,
          tags: ["healthcare", "expansion"],
        },
      }),
      prisma.customer.create({
        data: {
          organizationId: acmeOrg.id,
          name: "Priya Nair",
          email: "priya@cobaltlogistics.com",
          phone: "+1-312-555-0117",
          company: "Cobalt Logistics",
          industry: "Supply Chain",
          status: CustomerStatus.ACTIVE,
          ownerId: acmeRep.id,
          tags: ["mid-market"],
        },
      }),
    ]);

    const lead1 = await prisma.lead.create({
      data: {
        organizationId: acmeOrg.id,
        firstName: "Marcus",
        lastName: "Chen",
        email: "marcus.chen@vertexpay.io",
        company: "VertexPay",
        jobTitle: "VP of Revenue",
        source: LeadSource.WEBSITE,
        status: LeadStatus.NEW,
        score: 82,
        estimatedValue: 36000,
        ownerId: acmeRep.id,
      },
    });

    await prisma.lead.create({
      data: {
        organizationId: acmeOrg.id,
        firstName: "Hannah",
        lastName: "Kowalski",
        email: "hannah@lumina-ai.co",
        company: "Lumina AI",
        jobTitle: "Head of Operations",
        source: LeadSource.REFERRAL,
        status: LeadStatus.QUALIFIED,
        score: 91,
        estimatedValue: 54000,
        ownerId: acmeManager.id,
      },
    });

    const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const deal1 = await prisma.deal.create({
      data: {
        organizationId: acmeOrg.id,
        title: "Helios Cloud — Annual Seat Expansion",
        value: 48000,
        currency: "USD",
        pipelineId: acmePipeline.pipeline.id,
        stageId: acmePipeline.stages[3].id, // Negotiation
        customerId: helios.id,
        ownerId: acmeRep.id,
        status: DealStatus.OPEN,
        probability: 80,
        expectedCloseDate: daysFromNow(10),
        lastActivityAt: daysAgo(1),
      },
    });

    await prisma.deal.create({
      data: {
        organizationId: acmeOrg.id,
        title: "Meridian Health — Multi-Region Rollout",
        value: 72000,
        currency: "USD",
        pipelineId: acmePipeline.pipeline.id,
        stageId: acmePipeline.stages[2].id, // Proposal
        customerId: meridian.id,
        ownerId: acmeManager.id,
        status: DealStatus.OPEN,
        probability: 60,
        expectedCloseDate: daysFromNow(18),
        // Intentionally stale (19 days) to surface in Predictive Sales Intelligence
        lastActivityAt: daysAgo(19),
      },
    });

    await prisma.deal.create({
      data: {
        organizationId: acmeOrg.id,
        title: "Cobalt Logistics — Starter Platform License",
        value: 18500,
        currency: "USD",
        pipelineId: acmePipeline.pipeline.id,
        stageId: acmePipeline.stages[4].id, // Closed Won
        customerId: cobalt.id,
        ownerId: acmeRep.id,
        status: DealStatus.WON,
        probability: 100,
        closedAt: daysAgo(5),
        lastActivityAt: daysAgo(5),
      },
    });

    await prisma.task.create({
      data: {
        organizationId: acmeOrg.id,
        title: "Send revised security questionnaire to Clara",
        description: "Include SOC2 summary and data isolation overview before legal review.",
        status: TaskStatus.TODO,
        priority: TaskPriority.HIGH,
        dueDate: daysFromNow(2),
        assigneeId: acmeRep.id,
        creatorId: acmeManager.id,
        customerId: helios.id,
        dealId: deal1.id,
      },
    });

    await prisma.activity.createMany({
      data: [
        {
          organizationId: acmeOrg.id,
          type: ActivityType.CUSTOMER_CREATED,
          title: "Customer created: Helios Cloud",
          actorId: acmeRep.id,
          customerId: helios.id,
          occurredAt: daysAgo(12),
        },
        {
          organizationId: acmeOrg.id,
          type: ActivityType.DEAL_CREATED,
          title: "Deal opened: Helios Cloud — Annual Seat Expansion ($48,000)",
          actorId: acmeRep.id,
          customerId: helios.id,
          dealId: deal1.id,
          occurredAt: daysAgo(9),
        },
        {
          organizationId: acmeOrg.id,
          type: ActivityType.MEETING,
          title: "Executive pricing & architecture walkthrough",
          description: "Reviewed multi-tenant isolation and annual billing terms.",
          actorId: acmeRep.id,
          customerId: helios.id,
          dealId: deal1.id,
          occurredAt: daysAgo(1),
        },
        {
          organizationId: acmeOrg.id,
          type: ActivityType.LEAD_CREATED,
          title: "Inbound website lead: Marcus Chen (VertexPay)",
          actorId: acmeRep.id,
          leadId: lead1.id,
          occurredAt: daysAgo(1),
        },
      ],
    });

    await prisma.note.create({
      data: {
        organizationId: acmeOrg.id,
        content:
          "Clara confirmed Q1 budget is approved. Legal review is the final milestone before signature.",
        isPinned: true,
        authorId: acmeRep.id,
        customerId: helios.id,
        dealId: deal1.id,
      },
    });

    await prisma.workflow.create({
      data: {
        organizationId: acmeOrg.id,
        name: "Auto-route Website Leads",
        description: "Assign new website leads to Jordan Brooks and create a 24-hour follow-up task.",
        isActive: true,
        createdById: platformAdmin.id,
        conditions: {
          operator: "AND",
          rules: [
            { field: "lead.source", operator: "equals", value: "WEBSITE" },
            { field: "lead.status", operator: "equals", value: "NEW" },
          ],
        },
        actions: [
          { type: "ASSIGN_OWNER", config: { userId: acmeRep.id } },
          {
            type: "CREATE_TASK",
            config: {
              title: "Follow up with new website lead",
              priority: "HIGH",
              dueInHours: 24,
              assigneeId: acmeRep.id,
            },
          },
          {
            type: "SEND_NOTIFICATION",
            config: {
              userId: acmeRep.id,
              title: "New website lead assigned",
              body: "A new inbound website lead has been routed to your queue.",
            },
          },
        ],
        triggers: {
          create: {
            organizationId: acmeOrg.id,
            eventType: WorkflowEventType.LEAD_CREATED,
          },
        },
      },
    });
  }

  // 4. Seed Organization B: Northstar Labs (FREE) — Tenant Isolation Counterpart
  const northstarOrg = await prisma.organization.upsert({
    where: { slug: "northstar-labs" },
    update: { name: "Northstar Labs", currency: "USD", timezone: "UTC" },
    create: {
      name: "Northstar Labs",
      slug: "northstar-labs",
      currency: "USD",
      timezone: "UTC",
      settings: { defaultDealCurrency: "USD", staleDealDays: 10 },
    },
  });

  const northstarRoles = await seedOrganizationRoles(northstarOrg.id, permissionMap);
  const northstarPipeline = await seedDefaultPipeline(northstarOrg.id);

  await Promise.all([
    prisma.membership.upsert({
      where: {
        userId_organizationId: {
          userId: northstarOwner.id,
          organizationId: northstarOrg.id,
        },
      },
      update: { roleId: northstarRoles.get("OWNER")! },
      create: {
        userId: northstarOwner.id,
        organizationId: northstarOrg.id,
        roleId: northstarRoles.get("OWNER")!,
      },
    }),
    prisma.membership.upsert({
      where: {
        userId_organizationId: {
          userId: northstarRep.id,
          organizationId: northstarOrg.id,
        },
      },
      update: { roleId: northstarRoles.get("SALES_REP")! },
      create: {
        userId: northstarRep.id,
        organizationId: northstarOrg.id,
        roleId: northstarRoles.get("SALES_REP")!,
      },
    }),
  ]);

  await prisma.subscription.upsert({
    where: { organizationId: northstarOrg.id },
    update: { plan: SubscriptionPlan.FREE, status: SubscriptionStatus.ACTIVE, seatLimit: 5, workflowLimit: 3 },
    create: {
      organizationId: northstarOrg.id,
      plan: SubscriptionPlan.FREE,
      status: SubscriptionStatus.ACTIVE,
      provider: "MANUAL",
      seatLimit: 5,
      workflowLimit: 3,
    },
  });

  const existingNorthstarCustomers = await prisma.customer.count({
    where: { organizationId: northstarOrg.id },
  });

  if (existingNorthstarCustomers === 0) {
    const kestral = await prisma.customer.create({
      data: {
        organizationId: northstarOrg.id,
        name: "Liam Gallagher",
        email: "liam@kestralbio.com",
        company: "Kestral Bio",
        industry: "Biotech",
        status: CustomerStatus.ACTIVE,
        ownerId: northstarOwner.id,
      },
    });

    await prisma.deal.create({
      data: {
        organizationId: northstarOrg.id,
        title: "Kestral Bio — Research Portal Pilot",
        value: 24000,
        currency: "USD",
        pipelineId: northstarPipeline.pipeline.id,
        stageId: northstarPipeline.stages[1].id, // Discovery
        customerId: kestral.id,
        ownerId: northstarRep.id,
        status: DealStatus.OPEN,
        probability: 35,
      },
    });
  }

  console.log("ClientFlow seed complete.");
  console.log("Demo accounts (password: Password123!):");
  console.log("  - admin@clientflow.dev (Platform Admin + Acme Revenue Owner)");
  console.log("  - manager@acme.dev     (Acme Revenue Sales Manager)");
  console.log("  - rep@acme.dev         (Acme Revenue Sales Rep)");
  console.log("  - owner@northstar.dev  (Northstar Labs Owner)");
  console.log("  - rep@northstar.dev    (Northstar Labs Sales Rep)");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
