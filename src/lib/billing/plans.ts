export type PlanId = "FREE" | "PRO" | "ENTERPRISE";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  monthlyPriceCents: number;
  seatLimit: number;
  workflowLimit: number;
  description: string;
  features: string[];
}

export const PLAN_CATALOG: Record<PlanId, PlanDefinition> = {
  FREE: {
    id: "FREE",
    name: "Free",
    monthlyPriceCents: 0,
    seatLimit: 5,
    workflowLimit: 3,
    description: "For early-stage teams setting up their first CRM workspace.",
    features: [
      "Up to 5 team seats",
      "Up to 3 active workflow automations",
      "Multi-tenant pipeline & customer timeline",
      "Predictive deal health signals",
    ],
  },
  PRO: {
    id: "PRO",
    name: "Pro",
    monthlyPriceCents: 7900,
    seatLimit: 25,
    workflowLimit: 25,
    description: "For growing revenue teams automating lead routing and forecasting.",
    features: [
      "Up to 25 team seats",
      "Up to 25 workflow automations",
      "Full sales analytics & rep leaderboards",
      "AI Sales Assistant & audit logs",
    ],
  },
  ENTERPRISE: {
    id: "ENTERPRISE",
    name: "Enterprise",
    monthlyPriceCents: 24900,
    seatLimit: 250,
    workflowLimit: 100,
    description: "For multi-team organizations needing high limits and governance.",
    features: [
      "Up to 250 team seats",
      "Up to 100 workflow automations",
      "Priority support & custom billing",
      "PostgreSQL RLS & full audit compliance",
    ],
  },
};

export const PLAN_LIST: PlanDefinition[] = [
  PLAN_CATALOG.FREE,
  PLAN_CATALOG.PRO,
  PLAN_CATALOG.ENTERPRISE,
];
