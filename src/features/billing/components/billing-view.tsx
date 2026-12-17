"use client";

import { Check, CreditCard, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PLAN_LIST, type PlanId } from "@/lib/billing/plans";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  cancelSubscriptionAction,
  changePlanAction,
} from "@/server/actions/billing.actions";

interface BillingViewProps {
  orgSlug: string;
  canManage: boolean;
  stripeConfigured: boolean;
  subscription: {
    plan: PlanId;
    status: string;
    provider: string;
    seatLimit: number;
    workflowLimit: number;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: string | null;
  };
  usage: {
    activeSeats: number;
    workflowCount: number;
  };
  invoices: {
    id: string;
    amountCents: number;
    currency: string;
    status: string;
    description: string;
    issuedAt: string;
  }[];
}

export function BillingView({
  orgSlug,
  canManage,
  stripeConfigured,
  subscription,
  usage,
  invoices,
}: BillingViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activePlanTarget, setActivePlanTarget] = useState<PlanId | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const managedByStripe = subscription.provider === "STRIPE";
  const canManageLocally = canManage && !managedByStripe;

  const handlePlanChange = (plan: PlanId) => {
    setFeedback(null);
    setActivePlanTarget(plan);
    startTransition(async () => {
      const res = await changePlanAction(orgSlug, plan);
      setActivePlanTarget(null);
      if (!res.ok) {
        setFeedback({ type: "error", message: res.message });
        toast.error(res.message);
        return;
      }
      setFeedback({
        type: "success",
        message: `Workspace subscription updated to ${plan}.`,
      });
      toast.success(`Subscription updated to ${plan}.`);
      router.refresh();
    });
  };

  const confirmCancel = () => {
    setFeedback(null);
    startTransition(async () => {
      const res = await cancelSubscriptionAction(orgSlug);
      setCancelOpen(false);
      if (!res.ok) {
        setFeedback({ type: "error", message: res.message });
        toast.error(res.message);
        return;
      }
      setFeedback({
        type: "success",
        message: "Cancellation scheduled for the end of the current billing period.",
      });
      toast.success("Subscription cancellation scheduled.");
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="alert"
          className={
            feedback.type === "error"
              ? "rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              : "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          }
        >
          {feedback.message}
        </div>
      )}

      {/* Current Subscription Summary */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-brand" />
                Current Plan: {subscription.plan}
              </CardTitle>
              <CardDescription>
                {subscription.cancelAtPeriodEnd
                  ? "Scheduled to cancel at period end."
                  : subscription.currentPeriodEnd
                    ? `Active through ${formatDate(subscription.currentPeriodEnd)}`
                    : "Active on Free tier"}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success">{subscription.status}</Badge>
              <Badge variant="outline">
                {managedByStripe ? "Stripe Subscription" : "Local Billing"}
              </Badge>
              {stripeConfigured && <Badge variant="outline">Stripe Webhook Configured</Badge>}
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 text-sm">
          <div className="flex flex-wrap gap-6">
            <div>
              <p className="text-xs text-muted-foreground">Team Seats</p>
              <p className="font-semibold">
                {usage.activeSeats} / {subscription.seatLimit}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Workflows</p>
              <p className="font-semibold">
                {usage.workflowCount} / {subscription.workflowLimit}
              </p>
            </div>
          </div>

          {canManageLocally &&
            subscription.plan !== "FREE" &&
            !subscription.cancelAtPeriodEnd && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => setCancelOpen(true)}
              >
                Cancel Subscription
              </Button>
            )}
        </CardContent>
      </Card>

      {/* Plan Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {PLAN_LIST.map((plan) => {
          const isCurrent = subscription.plan === plan.id;
          return (
            <Card
              key={plan.id}
              className={
                isCurrent ? "border-brand ring-1 ring-brand/30 shadow-sm" : ""
              }
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{plan.name}</CardTitle>
                  {isCurrent && <Badge>Current</Badge>}
                </div>
                <p className="text-2xl font-bold mt-2">
                  {formatCurrency(plan.monthlyPriceCents / 100)}
                  <span className="text-xs font-normal text-muted-foreground">
                    {" "}
                    / month
                  </span>
                </p>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-xs text-foreground">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                {canManageLocally ? (
                  <Button
                    type="button"
                    className={
                      isCurrent
                        ? "w-full"
                        : "w-full bg-brand hover:bg-brand/90 text-white"
                    }
                    variant={isCurrent ? "outline" : "default"}
                    disabled={isCurrent || isPending}
                    onClick={() => handlePlanChange(plan.id)}
                  >
                    {activePlanTarget === plan.id && isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Updating...
                      </>
                    ) : isCurrent ? (
                      "Active Plan"
                    ) : (
                      `Switch to ${plan.name}`
                    )}
                  </Button>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {managedByStripe
                      ? "Manage this subscription in Stripe."
                      : "Contact a workspace owner to change plans."}
                  </p>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>

      {/* Invoice History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invoice History</CardTitle>
          <CardDescription>Recorded billing statements for this workspace.</CardDescription>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invoices issued yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between py-3 first:pt-0 last:pb-0 text-sm"
                >
                  <div>
                    <p className="font-medium">{inv.description}</p>
                    <p className="text-xs text-muted-foreground">
                      Issued {formatDate(inv.issuedAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="success">{inv.status}</Badge>
                    <span className="font-semibold">
                      {formatCurrency(inv.amountCents / 100, inv.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      <ConfirmDialog
        open={cancelOpen}
        title="Schedule subscription cancellation?"
        description="Your workspace will keep its current plan features until the end of the billing period, then revert to Free."
        confirmLabel="Confirm Cancellation"
        loading={isPending}
        onConfirm={confirmCancel}
        onClose={() => setCancelOpen(false)}
      />
    </div>
  );
}
