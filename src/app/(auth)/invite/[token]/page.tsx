import { AlertTriangle, Building2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";
import { RegisterForm } from "@/features/auth/components/register-form";
import { AcceptInviteButton } from "@/features/team/components/accept-invite-card";
import { getCurrentUser } from "@/lib/auth/session";
import { getInvitationPreview } from "@/server/services/team.service";

export const metadata: Metadata = {
  title: "Accept Team Invitation",
};

async function InviteContent({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ auth?: string | string[] }>;
}) {
  const { token } = await params;
  const [preview, user] = await Promise.all([
    getInvitationPreview(token),
    getCurrentUser(),
  ]);

  if (preview.status !== "VALID") {
    const messages: Record<string, string> = {
      NOT_FOUND: "This invitation link is invalid or does not exist.",
      REVOKED: "This invitation was revoked by an organization administrator.",
      ACCEPTED: "This invitation has already been accepted.",
      EXPIRED: "This invitation has expired. Ask your admin to send a new link.",
    };

    return (
      <Card className="shadow-sm">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">Invitation unavailable</CardTitle>
          <CardDescription>
            {messages[preview.status] ?? "Unable to process this invitation."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" className="w-full" asChild>
            <Link href="/login">Go to Sign In</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const emailMatches =
    user && user.email.toLowerCase() === preview.email.toLowerCase();
  const { auth } = await searchParams;
  const invitePath = `/invite/${token}`;

  if (!emailMatches && auth === "login") {
    return <LoginForm inviteToken={token} />;
  }
  if (!user && auth === "register") {
    return <RegisterForm inviteToken={token} />;
  }

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
          <Building2 className="h-5 w-5" />
        </div>
        <CardTitle className="text-xl">
          Join {preview.organizationName}
        </CardTitle>
        <CardDescription>
          {preview.invitedByName} invited{" "}
          <span className="font-medium text-foreground">{preview.email}</span> to
          join as <Badge variant="secondary">{preview.roleName}</Badge>.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {!user ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Sign in or create an account using{" "}
              <span className="font-medium text-foreground">
                {preview.email}
              </span>{" "}
              to accept this invitation.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="outline" asChild>
                <Link href={`${invitePath}?auth=login`}>Sign in</Link>
              </Button>
              <Button className="bg-brand hover:bg-brand/90 text-white" asChild>
                <Link href={`${invitePath}?auth=register`}>Create account</Link>
              </Button>
            </div>
          </div>
        ) : emailMatches ? (
          <AcceptInviteButton token={token} />
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              You are currently signed in as <strong>{user.email}</strong>, but
              this invitation is bound to <strong>{preview.email}</strong>.
            </div>
            <Button variant="outline" className="w-full" asChild>
              <Link href={`${invitePath}?auth=login`}>Switch account</Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ auth?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <Card className="p-6 text-center text-sm text-muted-foreground">
          Verifying invitation...
        </Card>
      }
    >
      <InviteContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
