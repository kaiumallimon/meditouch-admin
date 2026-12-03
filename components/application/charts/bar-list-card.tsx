"use client";

import { useState, type ReactNode } from "react";
import { Chip } from "@/components/base/badges/chip";
import { cx } from "@/utils/cx";

export interface BarListItem {
  name: string;
  value: number;
  subtitle?: string;
}

export interface BarListCardProps {
  title: string;
  subtitle?: string;
  metricLabel?: string;
  items: BarListItem[];
  initialVisible?: number;
  footer?: ReactNode;
  emptyMessage?: string;
  className?: string;
}

/**
 * BoardUI-styled Bar List Card: ranked rows with proportional share bars
 * behind labels, metric caption, and a show-more toggle pill.
 */
export function BarListCard({
  title,
  subtitle,
  metricLabel = "Events",
  items,
  initialVisible = 6,
  footer,
  emptyMessage = "No distribution data available yet.",
  className,
}: BarListCardProps) {
  const [expanded, setExpanded] = useState(false);

  const maxValue = items.reduce((max, item) => Math.max(max, item.value), 0);
  const visibleItems = expanded ? items : items.slice(0, initialVisible);
  const hasMore = items.length > initialVisible;

  return (
    <div
      className={cx(
        "flex flex-col justify-between rounded-3xl border border-separator-border bg-background-secondary-default p-5 shadow-xs",
        className
      )}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-title-2-semibold text-text-primary">{title}</h2>
          {subtitle && (
            <p className="text-body-2-regular text-text-secondary">
              {subtitle}
            </p>
          )}
        </div>
        <Chip color="neutral" variant="subtle">
          {metricLabel}
        </Chip>
      </div>

      {items.length === 0 ? (
        <div className="flex h-[240px] items-center justify-center rounded-2xl border border-dashed border-separator-border text-body-regular text-text-tertiary">
          {emptyMessage}
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-3">
          <div className="space-y-2">
            {visibleItems.map((item) => {
              const pct = maxValue > 0 ? Math.max(4, (item.value / maxValue) * 100) : 0;
              return (
                <div
                  key={item.name}
                  className="relative flex items-center justify-between gap-3 overflow-hidden rounded-xl bg-background-tertiary-default px-3 py-2"
                >
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 rounded-xl bg-accent-500/15 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                  <div className="relative z-10 min-w-0 flex items-center gap-2">
                    <span className="truncate font-mono text-body-medium text-text-primary">
                      {item.name}
                    </span>
                    {item.subtitle && (
                      <span className="hidden sm:inline text-caption-1-regular text-text-tertiary">
                        {item.subtitle}
                      </span>
                    )}
                  </div>
                  <span className="relative z-10 shrink-0 text-body-medium font-semibold text-text-primary tabular-nums">
                    {item.value.toLocaleString()}
                  </span>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="rounded-full border border-separator-border bg-background-tertiary-default px-3.5 py-1 text-caption-1-medium text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary transition-colors cursor-pointer"
              >
                {expanded
                  ? "Show less"
                  : `Show ${items.length - initialVisible} more`}
              </button>
            </div>
          )}

          {footer && (
            <div className="border-t border-separator-border pt-2.5 text-caption-1-regular text-text-tertiary">
              {footer}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
