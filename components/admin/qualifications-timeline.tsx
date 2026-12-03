"use client";

import { Chip } from "@/components/base/badges/chip";
import { cx } from "@/utils/cx";

export interface QualificationTimelineItem {
  degree: string;
  institution: string;
  year: string;
}

interface QualificationsTimelineProps {
  title?: string;
  emptyText?: string;
  items: QualificationTimelineItem[];
}

export function QualificationsTimeline({
  title = "Degrees & Qualifications",
  emptyText = "No degrees listed.",
  items,
}: QualificationsTimelineProps) {
  const sorted = [...items].sort(
    (a, b) => (parseInt(b.year, 10) || 0) - (parseInt(a.year, 10) || 0)
  );

  return (
    <div className="space-y-3">
      <h3 className="text-body-medium font-semibold text-text-primary">
        {title}
      </h3>

      {sorted.length === 0 ? (
        <p className="text-body-regular text-text-tertiary">{emptyText}</p>
      ) : (
        <ol className="space-y-3">
          {sorted.map((item, idx) => {
            const isLatest = idx === 0;
            const hasNext = idx < sorted.length - 1;
            return (
              <li
                key={`${item.degree}-${item.year}-${idx}`}
                className="relative pl-7"
              >
                {hasNext && (
                  <span
                    aria-hidden
                    className="absolute left-[9px] top-8 -bottom-6 w-[2px] bg-separator-border"
                  />
                )}
                <span
                  aria-hidden
                  className={cx(
                    "absolute left-0 top-3.5 flex size-5 items-center justify-center rounded-full border-2 bg-background-secondary-default",
                    isLatest
                      ? "border-accent-500"
                      : "border-separator-border"
                  )}
                >
                  <span
                    className={cx(
                      "size-2 rounded-full",
                      isLatest ? "bg-accent-500" : "bg-text-tertiary"
                    )}
                  />
                </span>

                <div className="rounded-2xl border border-separator-border bg-background-primary-default px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-body-medium font-semibold text-text-primary">
                      {item.degree}
                    </p>
                    <Chip
                      color={isLatest ? "purple" : "neutral"}
                      variant="subtle"
                      className="shrink-0"
                    >
                      {item.year || "—"}
                    </Chip>
                  </div>
                  <p className="mt-0.5 text-caption-1-regular text-text-secondary">
                    {item.institution}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
