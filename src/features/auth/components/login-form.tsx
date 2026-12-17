"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";
import { loginAction } from "@/server/actions/auth.actions";

const DEMO_ACCOUNTS = [
  { label: "Acme Owner (Admin)", email: "admin@clientflow.dev" },
  { label: "Acme Sales Rep", email: "rep@acme.dev" },
  { label: "Northstar Owner", email: "owner@northstar.dev" },
];

export function LoginForm({ inviteToken }: { inviteToken?: string }) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (data: LoginInput) => {
    setServerError(null);
    const result = await loginAction(data);
    if (!result.ok) {
      setServerError(result.message);
      return;
    }
    router.push(inviteToken ? `/invite/${inviteToken}` : result.data.redirectTo);
    router.refresh();
  };

  const fillDemo = (email: string) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", "Password123!", { shouldValidate: true });
    setServerError(null);
  };

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl">Sign in to ClientFlow</CardTitle>
        <CardDescription>
          Enter your work credentials to access your organization workspace.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Work email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full bg-brand hover:bg-brand/90 text-white"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>

        {(process.env.NODE_ENV === "development" ||
          process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS === "true") && (
          <div className="mt-6 rounded-lg border border-border bg-muted/50 p-3.5">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Demo accounts (password: <code className="font-mono text-foreground">Password123!</code>)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  onClick={() => fillDemo(acct.email)}
                  className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer"
                >
                  {acct.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </CardContent>

      <CardFooter className="justify-center border-t border-border pt-4 text-sm text-muted-foreground">
        New to ClientFlow?{" "}
        <Link
          href={inviteToken ? `/invite/${inviteToken}?auth=register` : "/register"}
          className="ml-1 font-medium text-brand hover:underline"
        >
          Create an account
        </Link>
      </CardFooter>
    </Card>
  );
}
