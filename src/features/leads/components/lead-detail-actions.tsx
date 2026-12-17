"use client";

import { ArrowRightLeft, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  convertLeadAction,
  updateLeadStatusAction,
} from "@/server/actions/lead.actions";

interface LeadDetailActionsProps {
  orgSlug: string;
  leadId: string;
  currentStatus: string;
  defaultDealTitle: string;
  defaultDealValue: number | null;
  canUpdate: boolean;
  canConvert: boolean;
}

const EDITABLE_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "UNQUALIFIED",
] as const;

export function LeadDetailActions({
  orgSlug,
  leadId,
  currentStatus,
  defaultDealTitle,
  defaultDealValue,
  canUpdate,
  canConvert,
}: LeadDetailActionsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [createDeal, setCreateDeal] = useState(true);
  const [dealTitle, setDealTitle] = useState(defaultDealTitle);
  const [dealValue, setDealValue] = useState(
    defaultDealValue !== null ? String(defaultDealValue) : ""
  );
  const [error, setError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);

  if (currentStatus === "CONVERTED") {
    return null;
  }

  const handleStatusChange = (
    status: (typeof EDITABLE_STATUSES)[number]
  ) => {
    setError(null);
    startTransition(async () => {
      const res = await updateLeadStatusAction(orgSlug, { leadId, status });
      if (!res.ok) {
        setError(res.message);
        toast.error(res.message);
        return;
      }
      toast.success(`Lead status updated to ${status}.`);
      router.refresh();
    });
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setConverting(true);
    const res = await convertLeadAction(orgSlug, {
      leadId,
      createDeal,
      dealTitle: createDeal ? dealTitle : undefined,
      dealValue: createDeal && dealValue !== "" ? Number(dealValue) : undefined,
    });
    setConverting(false);

    if (!res.ok) {
      setError(res.message);
      toast.error(res.message);
      return;
    }

    toast.success(
      res.data.dealId
        ? "Lead converted to Customer and Deal!"
        : "Lead converted to Customer!"
    );
    router.push(`/w/${orgSlug}/customers/${res.data.customerId}`);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {canUpdate && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Qualification Stage</CardTitle>
            <CardDescription>
              Update status as you qualify this prospect.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {EDITABLE_STATUSES.map((st) => (
              <Button
                key={st}
                type="button"
                size="sm"
                variant={currentStatus === st ? "default" : "outline"}
                disabled={isPending}
                onClick={() => handleStatusChange(st)}
              >
                {st}
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      {canConvert && (
        <Card className="border-indigo-200 bg-indigo-50/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowRightLeft className="h-4 w-4 text-brand" />
              Convert Lead
            </CardTitle>
            <CardDescription>
              Atomically create a Customer account and open a Deal in your
              default sales pipeline.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConvert} className="space-y-3.5">
              <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={createDeal}
                  onChange={(e) => setCreateDeal(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                Also open a new Deal in the default pipeline
              </label>

              {createDeal && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="conv-title">Deal Title</Label>
                    <Input
                      id="conv-title"
                      value={dealTitle}
                      onChange={(e) => setDealTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="conv-value">Deal Value ($)</Label>
                    <Input
                      id="conv-value"
                      type="number"
                      min="0"
                      value={dealValue}
                      onChange={(e) => setDealValue(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <Button
                type="submit"
                disabled={converting}
                className="bg-brand hover:bg-brand/90 text-white"
              >
                {converting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Converting...
                  </>
                ) : (
                  "Convert to Customer"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
