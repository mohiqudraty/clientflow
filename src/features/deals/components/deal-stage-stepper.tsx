"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  deleteDealAction,
  moveDealStageAction,
} from "@/server/actions/deal.actions";

interface StageOption {
  id: string;
  name: string;
  color: string;
  isWon: boolean;
  isLost: boolean;
}

interface DealStageStepperProps {
  orgSlug: string;
  dealId: string;
  dealTitle: string;
  currentStageId: string;
  stages: StageOption[];
  canUpdate: boolean;
  canDelete: boolean;
}

export function DealStageStepper({
  orgSlug,
  dealId,
  dealTitle,
  currentStageId,
  stages,
  canUpdate,
  canDelete,
}: DealStageStepperProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [lostStageTarget, setLostStageTarget] = useState<StageOption | null>(
    null
  );
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);

  const performStageMove = (stage: StageOption, lostReason?: string) => {
    setError(null);
    startTransition(async () => {
      const res = await moveDealStageAction(orgSlug, {
        dealId,
        stageId: stage.id,
        lostReason,
      });
      setLostStageTarget(null);
      if (!res.ok) {
        setError(res.message);
        toast.error(res.message);
        return;
      }
      toast.success(`Moved deal to ${stage.name}.`);
      router.refresh();
    });
  };

  const handleStageClick = (stage: StageOption) => {
    if (!canUpdate || stage.id === currentStageId) return;
    if (stage.isLost) {
      setLostStageTarget(stage);
      return;
    }
    performStageMove(stage);
  };

  const confirmDelete = () => {
    startTransition(async () => {
      const res = await deleteDealAction(orgSlug, dealId);
      setConfirmArchiveOpen(false);
      if (!res.ok) {
        setError(res.message);
        toast.error(res.message);
        return;
      }
      toast.success(`Archived deal "${dealTitle}".`);
      router.push(`/w/${orgSlug}/pipeline`);
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {stages.map((stage) => {
            const active = stage.id === currentStageId;
            return (
              <button
                key={stage.id}
                type="button"
                disabled={!canUpdate || isPending}
                onClick={() => handleStageClick(stage)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "border-brand bg-brand text-white shadow-xs"
                    : "border-border bg-card text-foreground hover:bg-accent",
                  canUpdate && !active && "cursor-pointer",
                  !canUpdate && "cursor-default opacity-80"
                )}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: active ? "#ffffff" : stage.color,
                  }}
                />
                {stage.name}
              </button>
            );
          })}
        </div>

        {canDelete && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => setConfirmArchiveOpen(true)}
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Archive Deal
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={lostStageTarget !== null}
        title="Mark deal as Closed Lost?"
        description="Optionally record why this opportunity was lost for analytics and team learning."
        confirmLabel="Mark Closed Lost"
        inputLabel="Lost reason (optional)"
        inputPlaceholder="e.g. Budget frozen, went with competitor..."
        loading={isPending}
        onConfirm={(reason) => {
          if (lostStageTarget) performStageMove(lostStageTarget, reason);
        }}
        onClose={() => setLostStageTarget(null)}
      />

      <ConfirmDialog
        open={confirmArchiveOpen}
        title="Archive deal?"
        description={`"${dealTitle}" will be archived and removed from your active pipeline.`}
        confirmLabel="Archive Deal"
        loading={isPending}
        onConfirm={confirmDelete}
        onClose={() => setConfirmArchiveOpen(false)}
      />
    </div>
  );
}
