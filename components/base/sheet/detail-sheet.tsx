"use client";

import { useEffect, type ReactNode } from "react";
import { RiCloseLine } from "@remixicon/react";
import { IconButton } from "@/components/base/buttons/icon-button";
import { cx } from "@/utils/cx";

export interface DetailSheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  headerExtra?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  headerClassName?: string;
}

/**
 * Responsive detail overlay:
 * - Centered modal on mobile / small screens (`< md`)
 * - Right-side slide-over sheet (520px) on `md+` screens
 */
export function DetailSheet({
  isOpen,
  onOpenChange,
  title,
  subtitle,
  headerExtra,
  children,
  footer,
  className,
  headerClassName,
}: DetailSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onOpenChange]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50">
      {/* Backdrop */}
      <div
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 bg-black/50 backdrop-blur-xs"
        aria-hidden
      />

      {/* Responsive Container: centered modal on < md, right sheet on md+ */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          "fixed z-10 flex flex-col overflow-hidden rounded-3xl border border-separator-border bg-background-secondary-default shadow-2xl",
          "inset-x-3 top-1/2 -translate-y-1/2 max-h-[86dvh]",
          "md:inset-y-3 md:right-3 md:left-auto md:top-3 md:translate-y-0 md:max-h-none md:w-[520px]",
          className
        )}
      >
        <div
          className={cx(
            "sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-separator-border bg-background-secondary-default px-6 py-4",
            headerClassName
          )}
        >
          <div className="min-w-0 space-y-1">
            <h2 className="truncate font-[family-name:var(--font-bricolage)] text-title-2-semibold text-text-primary">
              {title}
            </h2>
            {subtitle && (
              <p className="truncate text-caption-1-regular text-text-tertiary">
                {subtitle}
              </p>
            )}
            {headerExtra}
          </div>
          <IconButton
            icon={RiCloseLine}
            size="small"
            aria-label="Close"
            onClick={() => onOpenChange(false)}
          />
        </div>

        <div className="slim-scrollbar flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-separator-border px-6 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
