import {
  RiAlarmWarningLine,
  RiErrorWarningLine,
  RiTimeLine,
} from "@remixicon/react";
import { AnalyticsService } from "@/modules/analytics/analytics.service";
import { ButtonLink } from "@/components/base/buttons/button";
import { DashboardStats } from "@/components/admin/dashboard-stats";
import { RevenueChart } from "@/components/admin/revenue-chart";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  let summary = {
    totalRevenue: 0,
    totalAgents: 0,
    totalUsers: 0,
    totalDoctors: 0,
    pendingEmergencies: 0,
    pendingOrders: 0,
    dailyRevenue: [] as { date: string; revenue: number }[],
  };
  let dbError: string | null = null;

  try {
    summary = await new AnalyticsService().getDashboardSummary();
  } catch (err) {
    dbError =
      err instanceof Error ? err.message : "Failed to connect to MongoDB";
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-title-1-semibold text-text-primary">
          Dashboard Overview
        </h1>
        <p className="text-body-regular text-text-secondary">
          Real-time operations, revenue, and staff metrics across MediTouch.
        </p>
      </div>

      {dbError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-border-error bg-background-tertiary-error p-4 text-text-error-primary"
        >
          <RiErrorWarningLine className="size-5 shrink-0 mt-0.5" />
          <div>
            <p className="text-body-medium font-semibold">
              Database Connection Issue
            </p>
            <p className="text-caption-1-regular">{dbError}</p>
          </div>
        </div>
      )}

      <DashboardStats
        totalRevenue={summary.totalRevenue}
        totalAgents={summary.totalAgents}
        totalUsers={summary.totalUsers}
        totalDoctors={summary.totalDoctors}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex items-center justify-between rounded-3xl border border-separator-border bg-background-secondary-default p-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-body-medium text-text-secondary">
              <RiAlarmWarningLine className="size-4 text-text-error-primary" />
              <span>Pending Emergency Requests</span>
            </div>
            <p className="text-display-2-semibold text-text-primary">
              {summary.pendingEmergencies}
            </p>
          </div>
          <ButtonLink
            href="/emergency"
            variant="secondary"
            size="small"
            className="rounded-full px-4"
          >
            View Emergencies
          </ButtonLink>
        </div>

        <div className="flex items-center justify-between rounded-3xl border border-separator-border bg-background-secondary-default p-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-body-medium text-text-secondary">
              <RiTimeLine className="size-4 text-accent-500" />
              <span>Pending Pharmacy Orders</span>
            </div>
            <p className="text-display-2-semibold text-text-primary">
              {summary.pendingOrders}
            </p>
          </div>
          <ButtonLink
            href="/orders"
            variant="secondary"
            size="small"
            className="rounded-full px-4"
          >
            Manage Orders
          </ButtonLink>
        </div>
      </div>

      <RevenueChart data={summary.dailyRevenue} />
    </div>
  );
}
