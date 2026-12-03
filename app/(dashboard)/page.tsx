import Link from "next/link";
import {
  RiAlarmWarningLine,
  RiCoinsFill,
  RiErrorWarningLine,
  RiGroupFill,
  RiStethoscopeFill,
  RiTimeLine,
  RiUserStarFill,
} from "@remixicon/react";
import { AnalyticsService } from "@/modules/analytics/analytics.service";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { ButtonLink } from "@/components/base/buttons/button";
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

  const stats: Stat[] = [
    {
      icon: RiCoinsFill,
      label: "Total Revenue (bKash)",
      value: `৳${summary.totalRevenue.toLocaleString()}`,
      delta: "Live",
      deltaColor: "lime",
      tone: "purple",
      caption: "Completed bKash transactions",
    },
    {
      icon: RiUserStarFill,
      label: "Total Agents",
      value: summary.totalAgents.toString(),
      delta: "Active",
      deltaColor: "neutral",
      tone: "orange",
      caption: "Field assistance agents",
    },
    {
      icon: RiGroupFill,
      label: "Total Users",
      value: summary.totalUsers.toString(),
      delta: "Patients",
      deltaColor: "lime",
      tone: "emerald",
      caption: "Registered patient accounts",
    },
    {
      icon: RiStethoscopeFill,
      label: "Total Doctors",
      value: summary.totalDoctors.toString(),
      delta: "Verified",
      deltaColor: "neutral",
      tone: "blue",
      caption: "Registered medical specialists",
    },
  ];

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

      <StatCards variant="footer" stats={stats} />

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
