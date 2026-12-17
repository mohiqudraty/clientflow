import "server-only";
import { generateAiCompletion } from "@/lib/ai/provider";
import { redactSensitiveText } from "@/lib/ai/redact";
import { prisma } from "@/lib/db/prisma";
import { PERMISSIONS } from "@/lib/permissions/constants";
import { assertPermission } from "@/lib/permissions/guard";
import { CrmEntityError } from "@/server/services/customer.service";
import { getDealPrediction } from "@/server/services/predictive.service";
import type { TenantContext } from "@/types";

export type AiAssistantMode =
  | "SUMMARIZE_CUSTOMER"
  | "DRAFT_FOLLOW_UP"
  | "EXPLAIN_DEAL_RISK";

export async function runAiAssistant(
  ctx: TenantContext,
  input: {
    mode: AiAssistantMode;
    customerId?: string;
    dealId?: string;
  }
) {
  assertPermission(ctx, PERMISSIONS.AI_USE);

  let systemPrompt =
    "You are ClientFlow's B2B CRM Sales Assistant. Be concise, practical, and factual. Never invent customer facts or guarantee deal outcomes. Any drafted message must be ready for human review.";
  let userPrompt = "";

  if (input.dealId) {
    const [deal, prediction] = await Promise.all([
      prisma.deal.findFirst({
        where: {
          id: input.dealId,
          organizationId: ctx.organizationId,
          deletedAt: null,
        },
        include: {
          stage: { select: { name: true } },
          customer: { select: { name: true, company: true, industry: true } },
          activities: { orderBy: { occurredAt: "desc" }, take: 8 },
          notes: {
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            take: 5,
          },
        },
      }),
      getDealPrediction(ctx, input.dealId),
    ]);

    if (!deal) {
      throw new CrmEntityError("NOT_FOUND", "Deal not found.");
    }

    const sanitizedContext = redactSensitiveText(
      [
        `Deal: ${deal.title}`,
        `Stage: ${deal.stage.name} | Status: ${deal.status} | Value: ${deal.currency} ${Number(deal.value)}`,
        `Company: ${deal.customer?.company ?? "Unknown"} (${deal.customer?.industry ?? "Unspecified industry"})`,
        prediction
          ? `Predictive Estimate: ${prediction.estimatedProbability}% (Risk: ${prediction.riskLevel})`
          : "",
        prediction
          ? `Key Risk/Positive Factors: ${prediction.factors.map((f) => `${f.label}: ${f.detail}`).join("; ")}`
          : "",
        `Recent Activities: ${deal.activities.map((a) => `${a.type}: ${a.title}`).join(" | ") || "None"}`,
        `Recent Notes: ${deal.notes.map((n) => n.content).join(" | ") || "None"}`,
      ]
        .filter(Boolean)
        .join("\n")
    );

    if (input.mode === "EXPLAIN_DEAL_RISK") {
      userPrompt = `Analyze this deal's risk signals and provide: (1) a 2-sentence executive summary, (2) top 3 blockers/gaps, and (3) 3 concrete next actions for the rep.\n\n${sanitizedContext}`;
    } else {
      systemPrompt +=
        " Output a clean, polite, short follow-up email draft with a Subject line and body placeholders where appropriate.";
      userPrompt = `Draft a concise follow-up email for this opportunity based on its current stage and recent activity.\n\n${sanitizedContext}`;
    }
  } else if (input.customerId) {
    const customer = await prisma.customer.findFirst({
      where: {
        id: input.customerId,
        organizationId: ctx.organizationId,
        deletedAt: null,
      },
      include: {
        deals: {
          where: { deletedAt: null },
          include: { stage: { select: { name: true } } },
          take: 6,
        },
        activities: { orderBy: { occurredAt: "desc" }, take: 10 },
        notes: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    if (!customer) {
      throw new CrmEntityError("NOT_FOUND", "Customer not found.");
    }

    const missingFields: string[] = [];
    if (!customer.email) missingFields.push("email");
    if (!customer.phone) missingFields.push("phone");
    if (!customer.website) missingFields.push("website");
    if (!customer.industry) missingFields.push("industry");

    const sanitizedContext = redactSensitiveText(
      [
        `Account: ${customer.company ?? customer.name} | Status: ${customer.status} | Industry: ${customer.industry ?? "Missing"}`,
        `Missing CRM Profile Fields: ${missingFields.join(", ") || "None"}`,
        `Deals: ${customer.deals.map((d) => `${d.title} (${d.stage.name}, ${d.status}, ${d.currency} ${Number(d.value)})`).join(" | ") || "None"}`,
        `Recent Activities: ${customer.activities.map((a) => `${a.type}: ${a.title}`).join(" | ") || "None"}`,
        `Notes: ${customer.notes.map((n) => n.content).join(" | ") || "None"}`,
      ].join("\n")
    );

    if (input.mode === "SUMMARIZE_CUSTOMER") {
      userPrompt = `Summarize this customer relationship in bullet points, call out any missing CRM profile information, and suggest 2-3 high-impact next steps.\n\n${sanitizedContext}`;
    } else {
      systemPrompt +=
        " Output a clean, short follow-up message draft with a Subject line.";
      userPrompt = `Draft a helpful check-in follow-up message for this customer account.\n\n${sanitizedContext}`;
    }
  } else {
    throw new CrmEntityError("NOT_FOUND", "Customer or Deal ID is required.");
  }

  const response = await generateAiCompletion({ systemPrompt, userPrompt });

  await prisma.auditLog.create({
    data: {
      organizationId: ctx.organizationId,
      actorId: ctx.userId,
      action: "AI_ASSISTANT_USED",
      resourceType: input.dealId ? "Deal" : "Customer",
      resourceId: input.dealId ?? input.customerId,
      metadata: {
        mode: input.mode,
        configured: response.configured,
        provider: response.provider,
      },
    },
  });

  return response;
}
