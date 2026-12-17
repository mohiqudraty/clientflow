import "server-only";
import {
  InvoiceStatus,
  SubscriptionPlan,
  SubscriptionStatus,
} from "@prisma/client";
import { PLAN_CATALOG, type PlanId } from "@/lib/billing/plans";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import type { TenantContext } from "@/types";

export class BillingBusinessError extends Error {
  code: "CONFLICT" | "NOT_FOUND" | "FORBIDDEN";

  constructor(code: "CONFLICT" | "NOT_FOUND" | "FORBIDDEN", message: string) {
    super(message);
    this.name = "BillingBusinessError";
    this.code = code;
  }
}

export async function getBillingOverview(ctx: TenantContext) {
  assertPermission(ctx, PERMISSIONS.BILLING_READ);

  const [subscription, invoices, activeSeats, workflowCount] = await Promise.all([
    prisma.subscription.findUnique({
      where: { organizationId: ctx.organizationId },
    }),
    prisma.invoice.findMany({
      where: { organizationId: ctx.organizationId },
      orderBy: { issuedAt: "desc" },
      take: 25,
    }),
    prisma.membership.count({
      where: { organizationId: ctx.organizationId, status: "ACTIVE" },
    }),
    prisma.workflow.count({
      where: { organizationId: ctx.organizationId },
    }),
  ]);

  return {
    subscription: subscription
      ? {
          id: subscription.id,
          plan: subscription.plan as PlanId,
          status: subscription.status,
          provider: subscription.provider,
          seatLimit: subscription.seatLimit,
          workflowLimit: subscription.workflowLimit,
          cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
          currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
        }
      : {
          id: "",
          plan: "FREE" as PlanId,
          status: "ACTIVE",
          provider: "MANUAL",
          seatLimit: 5,
          workflowLimit: 3,
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
        },
    usage: {
      activeSeats,
      workflowCount,
    },
    invoices: invoices.map((inv) => ({
      id: inv.id,
      amountCents: inv.amountCents,
      currency: inv.currency,
      status: inv.status,
      description: inv.description ?? "Subscription charge",
      issuedAt: inv.issuedAt.toISOString(),
      paidAt: inv.paidAt?.toISOString() ?? null,
    })),
  };
}

export async function changeSubscriptionPlan(
  ctx: TenantContext,
  targetPlan: PlanId
) {
  assertPermission(ctx, PERMISSIONS.BILLING_MANAGE);

  const planDef = PLAN_CATALOG[targetPlan];
  const [activeSeats, workflowCount] = await Promise.all([
    prisma.membership.count({
      where: { organizationId: ctx.organizationId, status: "ACTIVE" },
    }),
    prisma.workflow.count({
      where: { organizationId: ctx.organizationId },
    }),
  ]);

  if (activeSeats > planDef.seatLimit) {
    throw new BillingBusinessError(
      "CONFLICT",
      `Cannot downgrade to ${planDef.name}: you currently have ${activeSeats} active seats (plan limit: ${planDef.seatLimit}).`
    );
  }

  if (workflowCount > planDef.workflowLimit) {
    throw new BillingBusinessError(
      "CONFLICT",
      `Cannot downgrade to ${planDef.name}: you have ${workflowCount} workflows (plan limit: ${planDef.workflowLimit}).`
    );
  }

  const nextPeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.subscription.findUnique({
      where: { organizationId: ctx.organizationId },
      select: { provider: true },
    });
    if (existing?.provider === "STRIPE") {
      throw new BillingBusinessError("CONFLICT", "Manage this subscription in Stripe.");
    }

    const subscription = await tx.subscription.upsert({
      where: { organizationId: ctx.organizationId },
      update: {
        plan: targetPlan as SubscriptionPlan,
        status: SubscriptionStatus.ACTIVE,
        seatLimit: planDef.seatLimit,
        workflowLimit: planDef.workflowLimit,
        cancelAtPeriodEnd: false,
        currentPeriodStart: new Date(),
        currentPeriodEnd: targetPlan === "FREE" ? null : nextPeriodEnd,
      },
      create: {
        organizationId: ctx.organizationId,
        plan: targetPlan as SubscriptionPlan,
        status: SubscriptionStatus.ACTIVE,
        provider: "MANUAL",
        seatLimit: planDef.seatLimit,
        workflowLimit: planDef.workflowLimit,
        currentPeriodEnd: targetPlan === "FREE" ? null : nextPeriodEnd,
      },
    });

    if (planDef.monthlyPriceCents > 0) {
      await tx.invoice.create({
        data: {
          organizationId: ctx.organizationId,
          subscriptionId: subscription.id,
          amountCents: planDef.monthlyPriceCents,
          currency: "USD",
          status: InvoiceStatus.PAID,
          description: `ClientFlow ${planDef.name} Plan — Monthly`,
          paidAt: new Date(),
        },
      });
    }

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "SUBSCRIPTION_UPDATED",
        resourceType: "Subscription",
        resourceId: subscription.id,
        metadata: { plan: targetPlan, seatLimit: planDef.seatLimit },
      },
    });

    return subscription;
  });
}

export async function cancelSubscription(ctx: TenantContext) {
  assertPermission(ctx, PERMISSIONS.BILLING_MANAGE);

  const sub = await prisma.subscription.findUnique({
    where: { organizationId: ctx.organizationId },
  });

  if (sub?.provider === "STRIPE") {
    throw new BillingBusinessError("CONFLICT", "Manage this subscription in Stripe.");
  }

  if (!sub || sub.plan === SubscriptionPlan.FREE) {
    throw new BillingBusinessError(
      "CONFLICT",
      "Free plan subscriptions do not require cancellation."
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.subscription.update({
      where: { id: sub.id },
      data: { cancelAtPeriodEnd: true },
    });

    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        actorId: ctx.userId,
        action: "SUBSCRIPTION_CANCEL_SCHEDULED",
        resourceType: "Subscription",
        resourceId: sub.id,
        metadata: { plan: sub.plan },
      },
    });
  });
}

/**
 * Idempotent Stripe webhook processor. Uses WebhookEvent.eventId uniqueness
 * so retried Stripe deliveries are never applied twice.
 */
export async function processStripeWebhookEvent(event: {
  id: string;
  type: string;
  data?: { object?: Record<string, unknown> };
}) {
  const existing = await prisma.webhookEvent.findUnique({
    where: { eventId: event.id },
    select: { id: true },
  });

  if (existing) {
    return { duplicate: true };
  }

  await prisma.$transaction(async (tx) => {
    await tx.webhookEvent.create({
      data: {
        provider: "STRIPE",
        eventId: event.id,
        eventType: event.type,
        status: "PROCESSED",
      },
    });

    const obj = event.data?.object ?? {};
    const providerSubId =
      typeof obj.subscription === "string"
        ? obj.subscription
        : typeof obj.id === "string"
          ? obj.id
          : null;

    if (
      event.type === "customer.subscription.deleted" &&
      providerSubId
    ) {
      await tx.subscription.updateMany({
        where: { providerSubscriptionId: providerSubId },
        data: {
          plan: SubscriptionPlan.FREE,
          status: SubscriptionStatus.CANCELED,
          seatLimit: PLAN_CATALOG.FREE.seatLimit,
          workflowLimit: PLAN_CATALOG.FREE.workflowLimit,
          cancelAtPeriodEnd: false,
        },
      });
    }

    if (
      event.type === "invoice.payment_failed" &&
      providerSubId
    ) {
      await tx.subscription.updateMany({
        where: { providerSubscriptionId: providerSubId },
        data: { status: SubscriptionStatus.PAST_DUE },
      });
    }
  });

  return { duplicate: false };
}
