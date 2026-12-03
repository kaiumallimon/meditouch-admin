"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { BrandWordmark } from "@/components/layout/brand-wordmark";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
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
          <div className="flex items-center gap-2.5">
            <Image
              src="/images/meditouch-standalone-logo.svg"
              alt="MediTouch Logo"
              width={44}
              height={44}
              className="object-contain"
              priority
            />
            <BrandWordmark className="text-title-1-regular" />
          </div>
          <div className="space-y-1">
            <h1 className="text-title-1-semibold text-text-primary">{title}</h1>
            <p className="text-body-regular text-text-secondary">{subtitle}</p>
          </div>
        </div>

        {children}
      </div>
    </div>
  );
}
