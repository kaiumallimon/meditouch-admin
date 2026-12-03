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
import { Chip } from "@/components/base/badges/chip";
import { cx } from "@/utils/cx";

export interface LineChartPoint {
  label: string;
  value: number;
  denied?: number;
  error?: number;
}

export interface LineChartCardProps {
  title: string;
  subtitle?: string;
  headline?: string;
  badge?: string;
  data: LineChartPoint[];
  emptyMessage?: string;
  className?: string;
}

/**
 * BoardUI-styled line/area chart card with gradient fill, curved interpolation,
 * and theme-aware tooltip.
 */
export function LineChartCard({
  title,
  subtitle,
  headline,
  badge,
  data,
  emptyMessage = "No activity recorded in this window yet.",
  className,
}: LineChartCardProps) {
  return (
    <div
      className={cx(
        "flex flex-col justify-between rounded-3xl border border-separator-border bg-background-secondary-default p-5 shadow-xs",
        className
      )}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-title-2-semibold text-text-primary">{title}</h2>
            {badge && (
              <Chip color="purple" variant="subtle">
                {badge}
              </Chip>
            )}
          </div>
          {subtitle && (
            <p className="text-body-2-regular text-text-secondary">
              {subtitle}
            </p>
          )}
        </div>
        {headline && (
          <div className="text-right">
            <p className="font-[family-name:var(--font-bricolage)] text-title-1-semibold text-text-primary tabular-nums">
              {headline}
            </p>
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="flex h-[240px] items-center justify-center rounded-2xl border border-dashed border-separator-border text-body-regular text-text-tertiary">
          {emptyMessage}
        </div>
      ) : (
        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ left: -12, right: 8, top: 8, bottom: 0 }}
            >
              <defs>
                <linearGradient id="auditActivityGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="0%"
                    stopColor="var(--color-accent-500)"
                    stopOpacity={0.28}
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--color-accent-500)"
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="var(--color-separator-border)"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "var(--color-background-secondary-default)",
                  borderColor: "var(--color-separator-border)",
                  borderRadius: "14px",
                  color: "var(--color-text-primary)",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
                }}
              />
              <Area
                name="Events"
                dataKey="value"
                type="monotone"
                fill="url(#auditActivityGrad)"
                stroke="var(--color-accent-500)"
                strokeWidth={2.25}
                activeDot={{
                  r: 5,
                  fill: "var(--color-accent-500)",
                  stroke: "var(--color-background-secondary-default)",
                  strokeWidth: 2,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
