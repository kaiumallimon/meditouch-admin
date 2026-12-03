"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyRevenuePoint } from "@/modules/analytics/analytics.types";

export function RevenueChart({ data }: { data: DailyRevenuePoint[] }) {
  return (
    <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6">
      <div className="mb-4 space-y-1">
        <h2 className="text-title-2-semibold text-text-primary">
          Daily Revenue (Current Month)
        </h2>
        <p className="text-body-regular text-text-secondary">
          Completed bKash pharmacy &amp; consultation payments for the current
          month
        </p>
      </div>

      {data.length === 0 ? (
        <div className="flex h-[280px] items-center justify-center text-body-regular text-text-tertiary">
          No bKash revenue recorded for this month yet.
        </div>
      ) : (
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ left: 8, right: 8, top: 8 }}>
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
                  backgroundColor: "var(--color-background-secondary-default)",
                  borderColor: "var(--color-separator-border)",
                  borderRadius: "12px",
                  color: "var(--color-text-primary)",
                }}
              />
              <Area
                dataKey="revenue"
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
  );
}
