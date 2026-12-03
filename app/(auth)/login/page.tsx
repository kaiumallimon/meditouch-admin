"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiErrorWarningLine, RiLockLine, RiMailLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { Input } from "@/components/base/input/input";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";
import { AuthShell } from "@/components/layout/auth-shell";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const res = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          panel: "web_admin",
          rememberMe,
        }),
      });

      const json = (await res.json()) as {
        success: boolean;
        error?: { code?: string; message?: string };
      };

      if (!res.ok || !json.success) {
        setErrorMsg(
          json.error?.message || "Invalid credentials or unauthorized role."
        );
        return;
      }

      toast.success("Welcome back to MediTouch Admin");
      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="MediTouch Admin"
      subtitle="Restricted to authorized administrators. Patient and doctor accounts are forbidden on this portal."
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-2xl border border-border-error bg-background-tertiary-error p-3.5 text-body-regular text-text-error-primary"
        >
          <RiErrorWarningLine className="size-5 shrink-0 mt-0.5" />
          <div>
            <p className="text-body-medium font-semibold">Access Denied</p>
            <p className="text-caption-1-regular">{errorMsg}</p>
          </div>
        </div>
      )}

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

        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          leadingIcon={RiLockLine}
          value={password}
          onChange={setPassword}
          isRequired
          autoComplete="current-password"
          fieldClassName="rounded-full h-11 px-4"
        />

        <div className="flex items-center justify-between px-1">
          <Checkbox
            size="sm"
            isSelected={rememberMe}
            onChange={setRememberMe}
          >
            Remember me
          </Checkbox>

          <Link
            href="/forgot-password"
            className="text-body-2-medium text-accent-500 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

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
              Verifying...
            </span>
          ) : (
            "Sign In to Admin"
          )}
        </Button>

        <div className="pt-2 text-center border-t border-separator-border">
          <Link
            href="/doctor-register"
            className="text-caption-1-medium text-accent-500 hover:underline"
          >
            Are you a doctor? Apply to join MediTouch &rarr;
          </Link>
        </div>
      </form>
    </AuthShell>
  );
}
