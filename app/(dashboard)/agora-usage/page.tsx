import { RiErrorWarningLine } from "@remixicon/react";
import { AgoraUsageClient } from "@/components/admin/agora-usage-client";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import {
  AgoraUsageService,
  type AgoraUsageSummary,
} from "@/modules/telemedicine/agora-usage.service";

export const dynamic = "force-dynamic";

export default async function AgoraUsagePage() {
  let summary: AgoraUsageSummary = {
    isConfigured: false,
    freeTierLimitMinutes: 10_000,
    monthBilledMinutes: 0,
    monthCallMinutes: 0,
    remainingFreeMinutes: 10_000,
    freeTierPercent: 0,
    totalCallsMonth: 0,
    completedCallsMonth: 0,
    activeCallsNow: 0,
    missedOrRejectedMonth: 0,
    videoCallsMonth: 0,
    audioCallsMonth: 0,
    dailyUsage: [],
    recentSessions: [],
  };
  let dbError: string | null = null;

  try {
    summary = await new AgoraUsageService().getUsageSummary();
  } catch (err) {
    dbError =
      err instanceof Error ? err.message : "Failed to load Agora usage metrics";
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agora RTC Usage"
        subtitle="Monitor monthly free-tier participant minutes, call activity, and consultation sessions."
      />

      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Agora Usage" }]}
      />

      {dbError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-border-error bg-background-tertiary-error p-4 text-text-error-primary"
        >
          <RiErrorWarningLine className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="text-body-medium font-semibold">
              Database Connection Issue
            </p>
            <p className="text-caption-1-regular">{dbError}</p>
          </div>
        </div>
      )}

      <AgoraUsageClient summary={summary} />
    </div>
  );
}
