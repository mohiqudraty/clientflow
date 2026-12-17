"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  Copy,
  Loader2,
  MailPlus,
  Trash2,
  UserMinus,
  UsersRound,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_DISPLAY_META } from "@/lib/permissions/constants";
import { formatDate, getInitials } from "@/lib/utils";
import {
  ALL_ROLE_KEYS,
  INVITABLE_ROLES,
  inviteMemberSchema,
  type InviteMemberInput,
} from "@/lib/validation/team";
import {
  inviteMemberAction,
  removeMemberAction,
  revokeInvitationAction,
  updateMemberRoleAction,
} from "@/server/actions/team.actions";
import type { RoleKey } from "@/types";

interface MemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  roleKey: RoleKey;
  roleName: string;
  status: string;
  joinedAt: string;
}

interface InvitationItem {
  id: string;
  email: string;
  roleKey: RoleKey;
  roleName: string;
  invitedByName: string;
  expiresAt: string;
}

interface TeamManagerProps {
  orgSlug: string;
  currentUserId: string;
  currentUserRole: RoleKey;
  canInvite: boolean;
  canManage: boolean;
  plan: string;
  seatLimit: number;
  seatsUsed: number;
  members: MemberItem[];
  invitations: InvitationItem[];
}

export function TeamManager({
  orgSlug,
  currentUserId,
  currentUserRole,
  canInvite,
  canManage,
  plan,
  seatLimit,
  seatsUsed,
  members,
  invitations,
}: TeamManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InviteMemberInput>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: "", roleKey: "SALES_REP" },
  });

  const onInviteSubmit = async (data: InviteMemberInput) => {
    setFeedback(null);
    setLastInviteUrl(null);
    const result = await inviteMemberAction(orgSlug, data);
    if (!result.ok) {
      setFeedback({ type: "error", message: result.message });
      toast.error(result.message);
      return;
    }

    setLastInviteUrl(result.data.inviteUrl);
    const msg = result.data.emailDelivered
      ? `Invitation sent to ${data.email}.`
      : `Invitation created for ${data.email}. Copy the invite link below to share.`;
    setFeedback({ type: "success", message: msg });
    toast.success(`Invitation created for ${data.email}.`);
    reset();
    router.refresh();
  };

  const handleCopy = async () => {
    if (!lastInviteUrl) return;
    await navigator.clipboard.writeText(lastInviteUrl);
    setCopied(true);
    toast.success("Invite link copied to clipboard.");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRoleChange = (membershipId: string, roleKey: RoleKey) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await updateMemberRoleAction(orgSlug, {
        membershipId,
        roleKey,
      });
      if (!result.ok) {
        setFeedback({ type: "error", message: result.message });
        toast.error(result.message);
        return;
      }
      setFeedback({ type: "success", message: "Member role updated." });
      toast.success("Member role updated.");
      router.refresh();
    });
  };

  const handleRemoveMember = (membershipId: string, name: string) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await removeMemberAction(orgSlug, membershipId);
      if (!result.ok) {
        setFeedback({ type: "error", message: result.message });
        toast.error(result.message);
        return;
      }
      setFeedback({ type: "success", message: `Removed ${name} from workspace.` });
      toast.success(`Removed ${name} from workspace.`);
      router.refresh();
    });
  };

  const handleRevokeInvite = (invitationId: string, email: string) => {
    setFeedback(null);
    startTransition(async () => {
      const result = await revokeInvitationAction(orgSlug, invitationId);
      if (!result.ok) {
        setFeedback({ type: "error", message: result.message });
        toast.error(result.message);
        return;
      }
      setFeedback({ type: "success", message: `Revoked invitation for ${email}.` });
      toast.success(`Revoked invitation for ${email}.`);
      router.refresh();
    });
  };

  const seatPercent = Math.min(100, Math.round((seatsUsed / seatLimit) * 100));

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {feedback && (
        <div
          role="alert"
          className={
            feedback.type === "error"
              ? "rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              : "rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          }
        >
          <p>{feedback.message}</p>
          {lastInviteUrl && (
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded bg-white/80 px-2.5 py-1.5 text-xs font-mono text-slate-800 border border-emerald-200">
                {lastInviteUrl}
              </code>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleCopy}
                className="shrink-0 bg-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy link
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Top Grid: Seat Usage + Invite Form */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Seat Allocation</CardTitle>
              <Badge variant="secondary">{plan}</Badge>
            </div>
            <CardDescription>
              Active members plus pending invitations count toward plan seats.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-semibold">
                {seatsUsed} / {seatLimit}
              </span>
              <span className="text-xs text-muted-foreground">
                {seatPercent}% used
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{ width: `${seatPercent}%` }}
              />
            </div>
          </CardContent>
        </Card>

        {canInvite ? (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MailPlus className="h-4 w-4 text-brand" />
                Invite a teammate
              </CardTitle>
              <CardDescription>
                Generate a 7-day, single-use signed invitation link bound to the invitee&apos;s email.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSubmit(onInviteSubmit)}
                className="flex flex-col gap-3 sm:flex-row sm:items-end"
                noValidate
              >
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="invite-email">Email address</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    placeholder="teammate@company.com"
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="text-xs text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div className="w-full sm:w-44 space-y-1.5">
                  <Label htmlFor="invite-role">Role</Label>
                  <select
                    id="invite-role"
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    {...register("roleKey")}
                  >
                    {INVITABLE_ROLES.map((rk) => (
                      <option key={rk} value={rk}>
                        {ROLE_DISPLAY_META[rk].name}
                      </option>
                    ))}
                  </select>
                </div>

                <Button
                  type="submit"
                  className="bg-brand hover:bg-brand/90 text-white"
                  disabled={isSubmitting || seatsUsed >= seatLimit}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    "Send invite"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card className="lg:col-span-2 flex items-center">
            <CardContent className="py-6 text-sm text-muted-foreground">
              You have read-only access to the team directory. Contact an Organization
              Owner or Admin to invite new members or change roles.
            </CardContent>
          </Card>
        )}
      </div>

      {/* Active Members Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Organization Members</CardTitle>
              <CardDescription>
                {members.length} member{members.length === 1 ? "" : "s"} with access to this workspace.
              </CardDescription>
            </div>
            <UsersRound className="h-4 w-4 text-muted-foreground" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border">
            {members.map((member) => {
              const isSelf = member.userId === currentUserId;
              const isOwnerTarget = member.roleKey === "OWNER";
              const canEditRow =
                canManage && !(isOwnerTarget && currentUserRole !== "OWNER");

              return (
                <div
                  key={member.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                      {getInitials(member.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-foreground">
                          {member.name}
                        </p>
                        {isSelf && <Badge variant="outline">You</Badge>}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.email} · Joined {formatDate(member.joinedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canEditRow ? (
                      <select
                        aria-label={`Role for ${member.name}`}
                        value={member.roleKey}
                        disabled={isPending}
                        onChange={(e) =>
                          handleRoleChange(member.id, e.target.value as RoleKey)
                        }
                        className="h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {ALL_ROLE_KEYS.filter(
                          (rk) => currentUserRole === "OWNER" || rk !== "OWNER"
                        ).map((rk) => (
                          <option key={rk} value={rk}>
                            {ROLE_DISPLAY_META[rk].name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Badge variant="secondary">{member.roleName}</Badge>
                    )}

                    {canEditRow && !isSelf && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={isPending}
                        onClick={() =>
                          handleRemoveMember(member.id, member.name)
                        }
                        title={`Remove ${member.name}`}
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      >
                        <UserMinus className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Pending Invitations */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pending Invitations</CardTitle>
          <CardDescription>
            Active invite links waiting to be accepted.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No pending invitations.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {inv.email}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Invited by {inv.invitedByName} · Expires{" "}
                      {formatDate(inv.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{inv.roleName}</Badge>
                    {canInvite && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleRevokeInvite(inv.id, inv.email)}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Revoke
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
