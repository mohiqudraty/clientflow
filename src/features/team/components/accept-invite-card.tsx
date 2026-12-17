"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { acceptInvitationAction } from "@/server/actions/team.actions";

export function AcceptInviteButton({ token }: { token: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAccept = async () => {
    setLoading(true);
    setError(null);
    const result = await acceptInvitationAction(token);
    if (!result.ok) {
      setError(result.message);
      setLoading(false);
      return;
    }
    router.push(`/w/${result.data.organizationSlug}`);
    router.refresh();
  };

  return (
    <div className="space-y-3">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      <Button
        type="button"
        onClick={handleAccept}
        disabled={loading}
        className="w-full bg-brand hover:bg-brand/90 text-white"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Joining workspace...
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4" />
            Accept invitation &amp; join workspace
          </>
        )}
      </Button>
    </div>
  );
}
