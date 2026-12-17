"use client";

import { Loader2, Mail, MessageSquarePlus, Phone, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MANUAL_ACTIVITY_TYPES } from "@/lib/validation/engagement";
import {
  createNoteAction,
  logActivityAction,
} from "@/server/actions/engagement.actions";

interface EntityEngagementBarProps {
  orgSlug: string;
  customerId?: string;
  dealId?: string;
  leadId?: string;
}

export function EntityEngagementBar({
  orgSlug,
  customerId,
  dealId,
  leadId,
}: EntityEngagementBarProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"NOTE" | "ACTIVITY">("NOTE");
  const [noteContent, setNoteContent] = useState("");
  const [activityType, setActivityType] =
    useState<(typeof MANUAL_ACTIVITY_TYPES)[number]>("CALL");
  const [activityTitle, setActivityTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await createNoteAction(orgSlug, {
      content: noteContent,
      customerId,
      dealId,
      leadId,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      toast.error(res.message);
      return;
    }
    toast.success("Note saved.");
    setNoteContent("");
    router.refresh();
  };

  const handleSubmitActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await logActivityAction(orgSlug, {
      type: activityType,
      title: activityTitle,
      customerId,
      dealId,
      leadId,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.message);
      toast.error(res.message);
      return;
    }
    toast.success(`${activityType} logged.`);
    setActivityTitle("");
    router.refresh();
  };

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={mode === "NOTE" ? "default" : "outline"}
            onClick={() => {
              setMode("NOTE");
              setError(null);
            }}
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            Add Note
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "ACTIVITY" ? "default" : "outline"}
            onClick={() => {
              setMode("ACTIVITY");
              setError(null);
            }}
          >
            <Phone className="h-3.5 w-3.5" />
            Log Call / Email / Meeting
          </Button>
        </div>

        {error && (
          <p className="text-xs text-destructive">{error}</p>
        )}

        {mode === "NOTE" ? (
          <form onSubmit={handleSubmitNote} className="space-y-2.5">
            <textarea
              rows={2}
              required
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write a note, decision, or follow-up context..."
              className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={submitting}
                className="bg-brand hover:bg-brand/90 text-white"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Note"
                )}
              </Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmitActivity} className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {MANUAL_ACTIVITY_TYPES.map((t) => (
                <Button
                  key={t}
                  type="button"
                  size="sm"
                  variant={activityType === t ? "secondary" : "ghost"}
                  onClick={() => setActivityType(t)}
                >
                  {t === "CALL" && <Phone className="h-3 w-3" />}
                  {t === "EMAIL" && <Mail className="h-3 w-3" />}
                  {t === "MEETING" && <Users className="h-3 w-3" />}
                  {t}
                </Button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                required
                value={activityTitle}
                onChange={(e) => setActivityTitle(e.target.value)}
                placeholder={`Summarize ${activityType.toLowerCase()}...`}
              />
              <Button
                type="submit"
                size="sm"
                disabled={submitting}
                className="bg-brand hover:bg-brand/90 text-white shrink-0"
              >
                {submitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "Log"
                )}
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
