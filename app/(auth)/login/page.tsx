"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RiErrorWarningLine, RiLockLine, RiMailLine, RiShieldCheckLine } from "@remixicon/react";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Spinner } from "@/components/base/spinner/spinner";
import { toast } from "@/components/base/toast/toast";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden bg-background-full p-6">
      {/* Subtle architectural dot-grid + faint medical cross watermark (theme-aware, no color gradients) */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            "radial-gradient(var(--color-separator-border) 1.25px, transparent 1.25px)",
          backgroundSize: "24px 24px",
        }}
      />
      <svg
        aria-hidden
        viewBox="0 0 200 200"
        className="pointer-events-none absolute -bottom-24 -left-24 size-[420px] text-separator-border/40"
      >
        <path
          d="M80 20h40v60h60v40h-60v60H80v-60H20V80h60V20z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
      <svg
        aria-hidden
        viewBox="0 0 200 200"
        className="pointer-events-none absolute -top-20 -right-20 size-[340px] text-separator-border/35"
      >
        <circle
          cx="100"
          cy="100"
          r="76"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeDasharray="6 6"
        />
        <path
          d="M42 100h28l12-26 18 52 14-34 10 8h34"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="absolute top-6 right-6 z-10">
        <ThemeToggle appearance="segmented" size="small" />
      </div>

      <div className="relative z-10 w-full max-w-[440px] rounded-3xl border border-separator-border bg-background-secondary-default p-8 shadow-md">
        <div className="flex flex-col items-center text-center space-y-3 pb-6">
          <Image
            src="/images/meditouch-standalone-logo.svg"
            alt="MediTouch Logo"
            width={56}
            height={56}
            className="object-contain"
            priority
          />
          <div className="space-y-1">
            <h1 className="text-title-1-semibold text-text-primary">
              MediTouch Admin
            </h1>
            <p className="text-body-regular text-text-secondary">
              Restricted to authorized administrators. Patient and doctor
              accounts are forbidden on this portal.
            </p>
          </div>
        </div>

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

          <Button
            type="submit"
            variant="primary"
            size="medium"
            disabled={loading}
            leadingIcon={loading ? undefined : RiShieldCheckLine}
            className="w-full rounded-full h-11 mt-2"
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
        </form>
      </div>
    </div>
  );
}
