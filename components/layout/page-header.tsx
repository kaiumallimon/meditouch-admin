"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { RiArrowRightSLine, RiMenuLine } from "@remixicon/react";
import { IconButton } from "@/components/base/buttons/icon-button";
import { useMobileNav } from "@/components/layout/mobile-nav-provider";
import { cx } from "@/utils/cx";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

/**
 * Page-level breadcrumb trail rendered inside page content.
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={cx("pt-4", className)}>
      <ol className="flex flex-wrap items-center gap-1 text-body-regular text-text-tertiary">
        {items.map((crumb, index) => {
          const isLast = index === items.length - 1;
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
                    isLast ? "font-medium text-text-secondary" : undefined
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
  );
}

export interface PageHeaderProps {
  /** Main page headline rendered in Bricolage Grotesk. */
  title: string;
  /** Optional descriptive subtitle below the headline. */
  subtitle?: string;
  /** Optional right-aligned action buttons or controls. */
  actions?: ReactNode;
  className?: string;
}

/**
 * Pinned page header with a Bricolage Grotesk title, optional subtitle,
 * optional action slot, and a bottom scroll-fade matching the sidebar.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: PageHeaderProps) {
  const mobileNav = useMobileNav();

  return (
    <div
      className={cx(
        "sticky top-0 z-20 -mx-2 bg-background-full px-2 pt-2 pb-4 sm:-mx-4 sm:px-4 lg:-mx-6 lg:px-6",
        className
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          {mobileNav && (
            <div className="lg:hidden pt-1">
              <IconButton
                icon={RiMenuLine}
                size="small"
                aria-label="Open navigation"
                onClick={mobileNav.open}
              />
            </div>
          )}

          <div className="min-w-0 space-y-1">
            <h1 className="truncate font-[family-name:var(--font-bricolage)] text-display-4-semibold text-text-primary">
              {title}
            </h1>

            {subtitle && (
              <p className="text-body-2-regular text-text-secondary">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </div>

      {/* Smooth bottom fade matching sidebar scroll fade */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-full h-10 bg-linear-to-b from-background-full via-background-full/80 to-transparent"
      />
    </div>
  );
}
