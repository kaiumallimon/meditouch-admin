"use client";

import {
  RiCheckDoubleFill,
  RiPhoneLine,
  RiPulseFill,
  RiTimeFill,
  RiVideoChatFill,
  RiVideoOnLine,
} from "@remixicon/react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  StatCards,
  type Stat,
} from "@/components/application/dashboard/stat-cards";
import type { AgoraUsageSummary } from "@/modules/telemedicine/agora-usage.service";

function formatDuration(seconds: number): string {
  if (seconds <= 0) return "0s";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

function statusPillClass(status: string): string {
  switch (status) {
    case "active":
    case "ended":
      return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    case "ringing":
      return "bg-accent-500/10 text-accent-500";
    case "rejected":
    case "missed":
      return "bg-rose-500/10 text-rose-600 dark:text-rose-400";
    default:
      return "bg-background-primary-default text-text-secondary";
  }
}

export function AgoraUsageClient({ summary }: { summary: AgoraUsageSummary }) {
  const stats: Stat[] = [
    {
      icon: RiVideoChatFill,
      label: "Free Tier Used (Month)",
      value: `${summary.monthBilledMinutes.toLocaleString()} min`,
      delta: `${summary.freeTierPercent}%`,
      deltaColor: summary.freeTierPercent > 80 ? "neutral" : "lime",
      tone: "purple",
      caption: `of ${summary.freeTierLimitMinutes.toLocaleString()} free participant mins`,
    },
    {
      icon: RiTimeFill,
      label: "Remaining Free Quota",
      value: `${summary.remainingFreeMinutes.toLocaleString()} min`,
      delta: summary.isConfigured ? "Active" : "Missing Keys",
      deltaColor: summary.isConfigured ? "lime" : "neutral",
      tone: "emerald",
      caption: `${summary.monthCallMinutes} total call mins this month`,
    },
    {
      icon: RiCheckDoubleFill,
      label: "Completed Calls",
      value: summary.completedCallsMonth.toString(),
      delta: `${summary.totalCallsMonth} total`,
      deltaColor: "neutral",
      tone: "blue",
      caption: `${summary.videoCallsMonth} video · ${summary.audioCallsMonth} audio`,
    },
    {
      icon: RiPulseFill,
      label: "Live / Missed Calls",
      value: `${summary.activeCallsNow} live`,
      delta: `${summary.missedOrRejectedMonth} missed`,
      deltaColor: "neutral",
      tone: "orange",
      caption: "Current month telemedicine activity",
    },
  ];

  return (
    <div className="space-y-6">
      <StatCards variant="footer" stats={stats} />

      {/* Free Tier Progress Card */}
      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-title-2-semibold text-text-primary">
              Monthly Free Tier Allowance
            </h2>
            <p className="text-body-regular text-text-secondary">
              Agora provides 10,000 free participant minutes per month (1-on-1
              calls count 2 participant-minutes per call minute).
            </p>
          </div>
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-caption-1-medium ${
              summary.isConfigured
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
            }`}
          >
            {summary.isConfigured
              ? "Agora Credentials Configured"
              : "Agora Keys Missing"}
          </span>
        </div>

        <div className="h-3 w-full overflow-hidden rounded-full bg-background-primary-default">
          <div
            className="h-full rounded-full bg-accent-500 transition-all"
            style={{ width: `${Math.max(summary.freeTierPercent, 1)}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between text-caption-1-regular text-text-tertiary">
          <span>
            {summary.monthBilledMinutes.toLocaleString()} participant-minutes
            used
          </span>
          <span>
            {summary.freeTierLimitMinutes.toLocaleString()} min monthly limit
          </span>
        </div>
      </div>

      {/* Daily Chart */}
      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6">
        <div className="mb-4 space-y-1">
          <h2 className="text-title-2-semibold text-text-primary">
            Daily Agora Minutes (Current Month)
          </h2>
          <p className="text-body-regular text-text-secondary">
            Participant-minutes consumed per day across video and audio
            consultations
          </p>
        </div>

        {summary.dailyUsage.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center text-body-regular text-text-tertiary">
            No telemedicine calls recorded for this month yet.
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={summary.dailyUsage}
                margin={{ left: 8, right: 8, top: 8 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke="var(--color-separator-border)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor:
                      "var(--color-background-secondary-default)",
                    borderColor: "var(--color-separator-border)",
                    borderRadius: "12px",
                    color: "var(--color-text-primary)",
                  }}
                />
                <Area
                  dataKey="billedMinutes"
                  name="Participant Mins"
                  type="monotone"
                  fill="var(--color-accent-500)"
                  fillOpacity={0.2}
                  stroke="var(--color-accent-500)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent Sessions Table */}
      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6">
        <div className="mb-4 space-y-1">
          <h2 className="text-title-2-semibold text-text-primary">
            Recent Telemedicine Sessions
          </h2>
          <p className="text-body-regular text-text-secondary">
            Latest 25 Agora RTC consultation sessions linked to appointments
          </p>
        </div>

        {summary.recentSessions.length === 0 ? (
          <div className="py-12 text-center text-body-regular text-text-tertiary">
            No consultation call sessions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body-regular">
              <thead>
                <tr className="border-b border-separator-border text-caption-1-medium text-text-tertiary">
                  <th className="pb-3 pr-4">Doctor</th>
                  <th className="pb-3 pr-4">Patient</th>
                  <th className="pb-3 pr-4">Serial</th>
                  <th className="pb-3 pr-4">Type</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3 pr-4">Duration</th>
                  <th className="pb-3 pr-4">Agora Mins</th>
                  <th className="pb-3">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator-border">
                {summary.recentSessions.map((s) => (
                  <tr key={s.id} className="text-text-primary">
                    <td className="py-3 pr-4 font-medium">{s.doctorName}</td>
                    <td className="py-3 pr-4 text-text-secondary">
                      {s.patientName}
                    </td>
                    <td className="py-3 pr-4">#{s.serialNumber}</td>
                    <td className="py-3 pr-4">
                      <span className="inline-flex items-center gap-1.5 text-caption-1-medium">
                        {s.callType === "video" ? (
                          <RiVideoOnLine className="size-3.5 text-accent-500" />
                        ) : (
                          <RiPhoneLine className="size-3.5 text-accent-500" />
                        )}
                        {s.callType === "video" ? "Video" : "Audio"}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-caption-2-medium capitalize ${statusPillClass(
                          s.status
                        )}`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-text-secondary">
                      {formatDuration(s.durationSeconds)}
                    </td>
                    <td className="py-3 pr-4 font-medium">
                      {s.billedMinutes} min
                    </td>
                    <td className="py-3 text-caption-1-regular text-text-tertiary">
                      {new Date(s.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
