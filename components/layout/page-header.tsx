import Link from "next/link";
import type { ReactNode } from "react";
import { RiArrowRightSLine } from "@remixicon/react";
import { cx } from "@/utils/cx";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface PageHeaderProps {
  /** Main page headline rendered in Bricolage Grotesk. */
  title: string;
  /** Optional descriptive subtitle below the headline. */
  subtitle?: string;
  /** Breadcrumb trail rendered below the headline/subtitle. */
  breadcrumbs: BreadcrumbItem[];
  /** Optional right-aligned action buttons or controls. */
  actions?: ReactNode;
  className?: string;
}

/**
 * Pinned page header with a Bricolage Grotesk title, optional subtitle,
 * breadcrumb trail, optional action slot, and a bottom scroll-fade.
 */
export function PageHeader({
  title,
  subtitle,
  breadcrumbs,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cx(
        "sticky top-0 z-20 -mx-1 bg-background-full/95 px-1 pt-1 pb-3 backdrop-blur-sm",
        className
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h1 className="truncate font-[family-name:var(--font-bricolage)] text-title-1-semibold text-text-primary">
            {title}
          </h1>

          {subtitle && (
            <p className="text-body-2-regular text-text-secondary">
              {subtitle}
            </p>
          )}

          {breadcrumbs.length > 0 && (
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1 text-body-regular text-text-tertiary">
                {breadcrumbs.map((crumb, index) => {
                  const isLast = index === breadcrumbs.length - 1;
                  return (
                    <li
                      key={`${crumb.label}-${index}`}
                      className="inline-flex items-center gap-1"
                    >
                      {index > 0 && (
                        <RiArrowRightSLine
                          className="size-3.5 shrink-0 text-text-tertiary/70"
                          aria-hidden
                        />
                      )}
                      {crumb.href && !isLast ? (
                        <Link
                          href={crumb.href}
                          className="transition-colors hover:text-text-primary"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span
                          aria-current={isLast ? "page" : undefined}
                          className={
                            isLast
                              ? "font-medium text-text-secondary"
                              : undefined
                          }
                        >
                          {crumb.label}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
        </div>

        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </div>

      {/* Bottom fade matching sidebar header/footer scroll fade */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-full h-6 bg-linear-to-b from-background-full via-background-full/80 to-transparent"
      />
    </div>
  );
}
