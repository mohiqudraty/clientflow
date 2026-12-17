"use client";

import { Check, Copy, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { runAiAssistantAction } from "@/server/actions/ai.actions";
import type { AiAssistantMode } from "@/server/services/ai-assistant.service";

interface AiAssistantPanelProps {
  orgSlug: string;
  aiConfigured: boolean;
  customerId?: string;
  dealId?: string;
  missingCustomerFields?: string[];
}

export function AiAssistantPanel({
  orgSlug,
  aiConfigured,
  customerId,
  dealId,
  missingCustomerFields,
}: AiAssistantPanelProps) {
  const [loadingMode, setLoadingMode] = useState<AiAssistantMode | null>(null);
  const [draft, setDraft] = useState("");
  const [meta, setMeta] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const invoke = async (mode: AiAssistantMode) => {
    setLoadingMode(mode);
    setError(null);
    const res = await runAiAssistantAction(orgSlug, {
      mode,
      customerId,
      dealId,
    });
    setLoadingMode(null);

    if (!res.ok) {
      setError(res.message);
      toast.error(res.message);
      return;
    }

    if (!res.data.configured) {
      setError(res.data.content);
      toast.error("AI provider is not configured.");
      return;
    }

    setDraft(res.data.content);
    setMeta(`${res.data.provider} · ${res.data.model ?? "default"}`);
    toast.success("AI draft generated — review before sending.");
  };

  const handleCopy = async () => {
    if (!draft) return;
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    toast.success("Reviewed draft copied to clipboard.");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand" />
            <CardTitle className="text-base">AI Sales Assistant</CardTitle>
          </div>
          <Badge variant={aiConfigured ? "success" : "secondary"}>
            {aiConfigured ? "Provider Connected" : "API Key Required"}
          </Badge>
        </div>
        <CardDescription>
          PII-redacted summaries and follow-up drafts. All AI content requires human review before external use.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3.5">
        {missingCustomerFields && missingCustomerFields.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
            <strong>Profile gaps detected:</strong> Missing{" "}
            {missingCustomerFields.join(", ")}. Complete these fields for stronger reporting.
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {customerId && !dealId && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loadingMode !== null}
              onClick={() => void invoke("SUMMARIZE_CUSTOMER")}
            >
              {loadingMode === "SUMMARIZE_CUSTOMER" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              Summarize Account
            </Button>
          )}

          {dealId && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loadingMode !== null}
              onClick={() => void invoke("EXPLAIN_DEAL_RISK")}
            >
              {loadingMode === "EXPLAIN_DEAL_RISK" && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              Explain Deal Risk
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loadingMode !== null}
            onClick={() => void invoke("DRAFT_FOLLOW_UP")}
          >
            {loadingMode === "DRAFT_FOLLOW_UP" && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            Draft Follow-Up Message
          </Button>
        </div>

        {error && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            {error}
          </div>
        )}

        {draft && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-1.5 text-xs text-indigo-900">
              <span className="flex items-center gap-1.5 font-medium">
                <ShieldAlert className="h-3.5 w-3.5" />
                AI Draft — review and edit carefully before sending externally
              </span>
              {meta && <span className="font-mono text-[11px]">{meta}</span>}
            </div>

            <textarea
              rows={7}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="flex w-full rounded-lg border border-input bg-background p-3 text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopy}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Reviewed Draft
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
