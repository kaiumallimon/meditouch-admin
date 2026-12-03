"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  RiErrorWarningLine,
  RiExternalLinkLine,
  RiHistoryLine,
  RiRefreshLine,
} from "@remixicon/react";
import { formatAuditActionLabel } from "@/modules/audit/audit.labels";
import type {
  AuditLogEntity,
  AuditOutcome,
  PaginatedAuditResult,
} from "@/modules/audit/audit.types";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
import { Skeleton } from "@/components/base/skeleton/skeleton";

const OUTCOME_COLORS: Record<AuditOutcome, "lime" | "orange" | "rose"> = {
  success: "lime",
  denied: "orange",
  error: "rose",
};

export interface ActivitySheetTarget {
  name: string;
  queryId: string;
  subtitle?: string;
}

export function ActivitySheet({
  target,
  onClose,
}: {
  target: ActivitySheetTarget | null;
  onClose: () => void;
}) {
  const [items, setItems] = useState<AuditLogEntity[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadActivity = useCallback(async (queryId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/admin/audit?q=${encodeURIComponent(queryId)}&limit=25`
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: PaginatedAuditResult;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to load activity");
      }
      setItems(json.data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!target) {
      setItems([]);
      setError(null);
      return;
    }
    void loadActivity(target.queryId);
  }, [target, loadActivity]);

  return (
    <DetailSheet
      isOpen={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={target ? `${target.name} — Activity` : "Activity"}
      subtitle={target?.subtitle}
      headerExtra={
        <div className="pt-1">
          <Link
            href="/audit"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-caption-1-medium text-accent-500 hover:underline"
          >
            <span>Open System Audit Logs</span>
            <RiExternalLinkLine className="size-3.5" />
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} shape="rect" className="h-16 w-full rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border-error bg-background-tertiary-error p-6 text-center">
          <RiErrorWarningLine className="size-6 text-text-error-primary" />
          <p className="text-body-regular text-text-error-primary">{error}</p>
          {target && (
            <Button
              type="button"
              variant="secondary"
              size="small"
              leadingIcon={RiRefreshLine}
              onClick={() => void loadActivity(target.queryId)}
              className="rounded-full px-4"
            >
              Retry
            </Button>
          )}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-separator-border p-8 text-center">
          <RiHistoryLine className="size-6 text-text-tertiary" />
          <p className="text-body-medium font-medium text-text-primary">
            No recent activity found
          </p>
          <p className="text-caption-1-regular text-text-tertiary">
            Audited actions involving this account will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((log) => (
            <div
              key={log.id}
              className="rounded-2xl border border-separator-border bg-background-tertiary-default p-3.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-body-medium font-medium text-text-primary">
                    {formatAuditActionLabel(log.action)}
                  </p>
                  <p className="truncate font-mono text-caption-2-regular text-text-tertiary">
                    {log.action} • {log.method} {log.path}
                  </p>
                </div>
                <Chip color={OUTCOME_COLORS[log.outcome]} variant="bold">
                  {log.statusCode}
                </Chip>
              </div>
              <div className="flex items-center justify-between text-caption-1-regular text-text-tertiary">
                <span>{new Date(log.timestamp).toLocaleString()}</span>
                <span className="font-mono">{log.durationMs}ms</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </DetailSheet>
  );
}
