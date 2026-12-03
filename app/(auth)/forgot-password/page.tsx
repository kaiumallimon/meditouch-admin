"use client";

import Link from "next/link";
import { useState } from "react";
import { RiArrowLeftLine, RiCheckboxCircleLine, RiMailLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { AuthShell } from "@/components/layout/auth-shell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setSentMessage(null);

    try {
      const res = await fetch("/api/v1/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const json = (await res.json()) as {
        success: boolean;
        data?: { message: string };
        error?: { message: string };
      };

      if (!res.ok || !json.success) {
        toast.error(json.error?.message || "Failed to request password reset");
        return;
      }

      const msg =
        json.data?.message ||
        "If an account exists for this email, a password reset link has been sent.";
      setSentMessage(msg);
      toast.success("Reset request processed");
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Forgot Password"
      subtitle="Enter your administrator email address and we will send you a password reset link."
    >
      {sentMessage ? (
        <div className="space-y-5">
          <div className="flex items-start gap-2.5 rounded-2xl border border-separator-border bg-background-tertiary-default p-4 text-body-regular text-text-primary">
            <RiCheckboxCircleLine className="size-5 shrink-0 text-accent-500 mt-0.5" />
            <p>{sentMessage}</p>
          </div>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-separator-border bg-background-tertiary-default h-11 text-body-medium text-text-primary hover:bg-background-tertiary-hover transition-colors"
          >
            <RiArrowLeftLine className="size-4" />
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            label="Admin Email"
            type="email"
            placeholder="admin@meditouch.com"
            leadingIcon={RiMailLine}
            value={email}
            onChange={setEmail}
            isRequired
            autoComplete="email"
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
                Sending link...
              </span>
            ) : (
              "Send Reset Link"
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
      )}
    </AuthShell>
  );
}
