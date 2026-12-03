"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RiArrowLeftLine, RiErrorWarningLine, RiLockLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { AuthShell } from "@/components/layout/auth-shell";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!token) {
      setErrorMsg("Missing password reset token. Please request a new link.");
      return;
    }

    if (newPassword.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const json = (await res.json()) as {
        success: boolean;
        error?: { message?: string };
      };

      if (!res.ok || !json.success) {
        setErrorMsg(json.error?.message || "Invalid or expired reset token.");
        return;
      }

      toast.success("Password reset successfully! Please sign in.");
      router.push("/login");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl border border-border-error bg-background-tertiary-error p-3.5 text-body-regular text-text-error-primary"
        >
          <RiErrorWarningLine className="size-5 shrink-0 mt-0.5" />
          <p className="text-caption-1-regular">{errorMsg}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <Input
          label="New Password"
          type="password"
          placeholder="Minimum 8 characters"
          leadingIcon={RiLockLine}
          value={newPassword}
          onChange={setNewPassword}
          isRequired
          autoComplete="new-password"
          fieldClassName="rounded-full h-11 px-4"
        />

        <Input
          label="Confirm New Password"
          type="password"
          placeholder="Re-enter new password"
          leadingIcon={RiLockLine}
          value={confirmPassword}
          onChange={setConfirmPassword}
          isRequired
          autoComplete="new-password"
          fieldClassName="rounded-full h-11 px-4"
        />

        <Button
          type="submit"
          variant="primary"
          size="medium"
          disabled={loading}
          className="w-full rounded-full h-11"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <Spinner size="sm" />
              Updating Password...
            </span>
          ) : (
            "Reset Password"
          )}
        </Button>

        <div className="text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-body-2-medium text-text-secondary hover:text-text-primary"
          >
            <RiArrowLeftLine className="size-4" />
            Back to Sign In
          </Link>
        </div>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Reset Password"
      subtitle="Choose a strong new password (at least 8 characters) for your MediTouch account."
    >
      <Suspense
        fallback={
          <div className="flex justify-center py-8">
            <Spinner size="md" />
          </div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
