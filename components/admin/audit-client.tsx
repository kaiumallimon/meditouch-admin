"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RiCheckboxCircleFill,
  RiErrorWarningFill,
  RiEyeLine,
  RiHistoryFill,
  RiHistoryLine,
  RiLayoutGridLine,
  RiShieldKeyholeFill,
  RiTableLine,
} from "@remixicon/react";
import type {
  AuditCategory,
  AuditLogEntity,
  AuditOutcome,
  AuditSortOption,
  PaginatedAuditResult,
} from "@/modules/audit/audit.types";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { BarListCard } from "@/components/application/charts/bar-list-card";
import { LineChartCard } from "@/components/application/charts/line-chart-card";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Pagination } from "@/components/base/pagination/pagination";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { PillTab, PillTabList } from "@/components/base/tabs/pill-tab";
import { toast } from "@/components/base/toast/toast";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

const OUTCOME_COLORS: Record<AuditOutcome, "lime" | "orange" | "rose"> = {
  success: "lime",
  denied: "orange",
  error: "rose",
};

export function AuditClient({
  initialData,
}: {
  initialData: PaginatedAuditResult;
}) {
  const [data, setData] = useState<PaginatedAuditResult>(initialData);
  const [loading, setLoading] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, isDebouncing] = useDebouncedValue(
    searchInput.trim(),
    350
  );
  const [category, setCategory] = useState<string>("all");
  const [outcome, setOutcome] = useState<string>("all");
  const [sort, setSort] = useState<AuditSortOption>("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [detailLog, setDetailLog] = useState<AuditLogEntity | null>(null);

  const isFirstRender = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  const fetchLogs = useCallback(
    async (
      targetPage: number,
      targetLimit: number,
      targetQuery: string,
      targetCat: string,
      targetOutcome: string,
      targetSort: AuditSortOption
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const sp = new URLSearchParams();
        sp.set("page", String(targetPage));
        sp.set("limit", String(targetLimit));
        sp.set("sort", targetSort);
        if (targetQuery) sp.set("q", targetQuery);
        if (targetCat !== "all") sp.set("category", targetCat);
        if (targetOutcome !== "all") sp.set("outcome", targetOutcome);

        const res = await fetch(`/api/v1/admin/audit?${sp.toString()}`, {
          signal: controller.signal,
        });
        const json = (await res.json()) as {
          success: boolean;
          data?: PaginatedAuditResult;
          error?: { message: string };
        };
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error?.message || "Failed to load audit logs");
        }
        setData(json.data);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        toast.error(
          err instanceof Error ? err.message : "Failed to load audit logs"
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    setPage(1);
    void fetchLogs(1, limit, debouncedSearch, category, outcome, sort);
  }, [debouncedSearch, category, outcome, sort, limit, fetchLogs]);

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    void fetchLogs(nextPage, limit, debouncedSearch, category, outcome, sort);
  }

  const statsCards: Stat[] = [
    {
      icon: RiHistoryFill,
      label: "Total Events",
      value: data.stats.totalEvents.toLocaleString(),
      delta: "90d TTL",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Recorded platform API events",
    },
    {
      icon: RiCheckboxCircleFill,
      label: "Successful",
      value: data.stats.successCount.toLocaleString(),
      delta: "2xx",
      deltaColor: "lime",
      tone: "blue",
      caption: "Authorized completed requests",
    },
    {
      icon: RiShieldKeyholeFill,
      label: "Denied",
      value: data.stats.deniedCount.toLocaleString(),
      delta: "401 / 403",
      deltaColor: "neutral",
      tone: "orange",
      caption: "Blocked or unauthorized attempts",
    },
    {
      icon: RiErrorWarningFill,
      label: "Errors",
      value: data.stats.errorCount.toLocaleString(),
      delta: "4xx / 5xx",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Validation or server errors",
    },
  ];

  const startIndex = data.total === 0 ? 0 : (data.page - 1) * data.limit + 1;
  const endIndex = Math.min(data.page * data.limit, data.total);

  return (
    <div className="w-full space-y-6 pb-12">
      {/* 1. Pinned Header */}
      <PageHeader
        title="System Audit Logs"
        subtitle="Privacy-safe security & API activity trail with masked PII and 90-day retention."
      />

      {/* 2. Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "System Audit Logs" },
        ]}
      />

      {/* 3. Stats Cards */}
      <StatCards variant="footer" stats={statsCards} />

      {/* 4. Activity Over Time & Event Distribution */}
      <div className="grid gap-4 lg:grid-cols-12">
        <LineChartCard
          title="Activity Over Time"
          subtitle="Daily API & security event volume across the last 7 days"
          headline={`${data.stats.totalEvents.toLocaleString()} ${
            data.stats.totalEvents === 1 ? "event" : "events"
          }`}
          badge="7 Days"
          data={data.stats.activityOverTime}
          className="lg:col-span-7"
        />
        <BarListCard
          title="Event Distribution"
          subtitle="Top 5 most frequent audited actions"
          metricLabel="Events"
          items={data.stats.eventDistribution}
          initialVisible={5}
          className="lg:col-span-5"
        />
      </div>

      {/* 5. Unified BoardUI Table/Grid Card */}
      <div className="w-full rounded-3xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 flex flex-col gap-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <p className="text-caption-1-regular text-text-tertiary">
              Total Results
            </p>
            <p className="text-body-medium font-semibold text-text-primary">
              {data.total.toLocaleString()}{" "}
              {data.total === 1 ? "event" : "events"}
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <SearchField
              aria-label="Search audit logs"
              placeholder="Search action, path, actor..."
              value={searchInput}
              onChange={setSearchInput}
              isLoading={isDebouncing || loading}
              className="w-full sm:w-64"
            />

            <Select
              aria-label="Filter by category"
              selectedKey={category}
              onSelectionChange={(k) =>
                setCategory((String(k) as AuditCategory | "all") || "all")
              }
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[155px] justify-between"
            >
              <SelectItem id="all">All Categories</SelectItem>
              <SelectItem id="auth">Auth</SelectItem>
              <SelectItem id="admin">Admin</SelectItem>
              <SelectItem id="doctor">Doctor</SelectItem>
              <SelectItem id="user">User</SelectItem>
              <SelectItem id="operations">Operations</SelectItem>
              <SelectItem id="security">Security</SelectItem>
            </Select>

            <Select
              aria-label="Filter by outcome"
              selectedKey={outcome}
              onSelectionChange={(k) =>
                setOutcome((String(k) as AuditOutcome | "all") || "all")
              }
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[140px] justify-between"
            >
              <SelectItem id="all">All Outcomes</SelectItem>
              <SelectItem id="success">Success</SelectItem>
              <SelectItem id="denied">Denied (401/403)</SelectItem>
              <SelectItem id="error">Error</SelectItem>
            </Select>

            <Select
              aria-label="Sort audit logs"
              selectedKey={sort}
              onSelectionChange={(k) =>
                setSort((String(k) as AuditSortOption) || "newest")
              }
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[150px] justify-between"
            >
              <SelectItem id="newest">Newest First</SelectItem>
              <SelectItem id="oldest">Oldest First</SelectItem>
              <SelectItem id="slowest">Slowest First</SelectItem>
            </Select>

            <PillTabList aria-label="View mode" className="shrink-0">
              <PillTab
                icon={RiTableLine}
                isSelected={viewMode === "table"}
                onSelect={() => setViewMode("table")}
                className="px-2.5"
              >
                <span className="sr-only">Table view</span>
              </PillTab>
              <PillTab
                icon={RiLayoutGridLine}
                isSelected={viewMode === "grid"}
                onSelect={() => setViewMode("grid")}
                className="px-2.5"
              >
                <span className="sr-only">Grid view</span>
              </PillTab>
            </PillTabList>
          </div>
        </div>

        {viewMode === "table" ? (
          <div className="rounded-2xl border border-separator-border overflow-hidden">
            {loading ? (
              <div aria-busy="true" className="space-y-2 p-3">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <Skeleton
                    key={idx}
                    shape="rect"
                    className="h-12 w-full rounded-xl"
                  />
                ))}
              </div>
            ) : (
              <Table aria-label="Audit logs table" size="md">
                <TableHeader>
                  <TableColumn isRowHeader>Action</TableColumn>
                  <TableColumn>Category</TableColumn>
                  <TableColumn>Outcome</TableColumn>
                  <TableColumn>Actor</TableColumn>
                  <TableColumn>IP (Masked)</TableColumn>
                  <TableColumn>Time</TableColumn>
                  <TableColumn>Details</TableColumn>
                </TableHeader>
                <TableBody
                  items={data.items}
                  renderEmptyState={() => (
                    <div className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto gap-2">
                        <div className="size-12 rounded-2xl bg-background-tertiary-default flex items-center justify-center text-text-tertiary">
                          <RiHistoryLine className="size-6" />
                        </div>
                        <span className="text-body-medium font-semibold text-text-primary">
                          No audit events yet
                        </span>
                        <p className="text-body-2-regular text-text-secondary">
                          API activity and security events will appear here.
                        </p>
                      </div>
                    </div>
                  )}
                >
                  {(log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="min-w-0">
                          <div className="font-mono text-body-medium text-text-primary">
                            {log.action}
                          </div>
                          <div className="text-caption-1-regular text-text-tertiary">
                            {log.method} {log.path} ({log.statusCode})
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Chip color="purple" variant="subtle">
                          {log.category}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        <Chip color={OUTCOME_COLORS[log.outcome]} variant="bold">
                          {log.outcome}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        <div className="text-caption-1-regular text-text-secondary">
                          {log.actor.emailMasked ||
                            log.actor.userId ||
                            "anonymous"}
                        </div>
                        {log.actor.role && (
                          <div className="text-caption-2-regular text-text-tertiary">
                            {log.actor.role}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-caption-1-regular text-text-tertiary">
                        {log.ipMasked || "—"}
                      </TableCell>
                      <TableCell className="text-caption-1-regular text-text-secondary whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <IconButton
                          icon={RiEyeLine}
                          size="small"
                          aria-label="Inspect audit event"
                          onClick={() => setDetailLog(log)}
                        />
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        ) : loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton
                key={i}
                shape="rect"
                className="h-36 w-full rounded-2xl"
              />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <div className="py-12 text-center text-body-regular text-text-tertiary">
            No audit events found.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map((log) => (
              <div
                key={log.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-body-medium font-semibold text-text-primary">
                      {log.action}
                    </p>
                    <p className="truncate text-caption-1-regular text-text-tertiary">
                      {log.method} {log.path}
                    </p>
                  </div>
                  <IconButton
                    icon={RiEyeLine}
                    size="small"
                    aria-label="Inspect audit event"
                    onClick={() => setDetailLog(log)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Chip color="purple" variant="subtle">
                    {log.category}
                  </Chip>
                  <Chip color={OUTCOME_COLORS[log.outcome]} variant="bold">
                    {log.outcome} ({log.statusCode})
                  </Chip>
                </div>

                <div className="flex items-center justify-between border-t border-separator-border pt-2.5 text-caption-1-regular text-text-tertiary">
                  <span className="truncate">
                    {log.actor.emailMasked || "anonymous"}
                  </span>
                  <span className="shrink-0">{log.durationMs}ms</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-separator-border pt-4">
          <div className="flex items-center gap-3">
            <span className="text-caption-1-regular text-text-secondary">
              Showing{" "}
              <span className="font-medium text-text-primary">
                {startIndex.toLocaleString()}
              </span>{" "}
              to{" "}
              <span className="font-medium text-text-primary">
                {endIndex.toLocaleString()}
              </span>{" "}
              of{" "}
              <span className="font-medium text-text-primary">
                {data.total.toLocaleString()}
              </span>
            </span>

            <Select
              aria-label="Rows per page"
              selectedKey={String(limit)}
              onSelectionChange={(k) => setLimit(Number(k) || 20)}
              size="sm"
              triggerClassName="rounded-full px-3 min-w-[95px] justify-between"
            >
              <SelectItem id="20">20 / page</SelectItem>
              <SelectItem id="50">50 / page</SelectItem>
              <SelectItem id="100">100 / page</SelectItem>
            </Select>
          </div>

          <div className="w-full sm:w-auto">
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onChange={handlePageChange}
            />
          </div>
        </div>
      </div>

      <DetailSheet
        isOpen={detailLog !== null}
        onOpenChange={(open) => {
          if (!open) setDetailLog(null);
        }}
        title={detailLog?.action ?? "Audit Event"}
        subtitle={
          detailLog ? `${detailLog.method} ${detailLog.path}` : undefined
        }
        footer={
          <Button
            type="button"
            variant="primary"
            size="small"
            onClick={() => setDetailLog(null)}
            className="rounded-full px-4"
          >
            Close
          </Button>
        }
      >
        {detailLog && (
          <div className="space-y-4 text-body-regular">
            <div className="flex flex-wrap items-center gap-2">
              <Chip color="purple" variant="bold">
                {detailLog.category}
              </Chip>
              <Chip color={OUTCOME_COLORS[detailLog.outcome]} variant="bold">
                {detailLog.outcome} ({detailLog.statusCode})
              </Chip>
              <Chip color="neutral" variant="subtle">
                {detailLog.durationMs}ms
              </Chip>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Actor (Masked)
                </p>
                <p className="text-body-medium text-text-primary mt-0.5 break-all">
                  {detailLog.actor.emailMasked || "anonymous"}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Role
                </p>
                <p className="text-body-medium text-text-primary mt-0.5">
                  {detailLog.actor.adminRole || detailLog.actor.role || "—"}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Target Resource
                </p>
                <p className="font-mono text-caption-1-regular text-text-primary mt-0.5 break-all">
                  {detailLog.target?.resourceType
                    ? `${detailLog.target.resourceType}:${detailLog.target.resourceId ?? "—"}`
                    : "—"}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Masked IP
                </p>
                <p className="font-mono text-caption-1-regular text-text-primary mt-0.5">
                  {detailLog.ipMasked || "—"}
                </p>
              </div>
              {detailLog.errorCode && (
                <div className="col-span-2">
                  <p className="text-caption-1-regular text-text-tertiary">
                    Error Code
                  </p>
                  <p className="font-mono text-caption-1-semibold text-text-error-primary mt-0.5">
                    {detailLog.errorCode}
                  </p>
                </div>
              )}
              <div className="col-span-2">
                <p className="text-caption-1-regular text-text-tertiary">
                  User Agent
                </p>
                <p className="text-caption-1-regular text-text-secondary mt-0.5 break-all">
                  {detailLog.userAgent || "—"}
                </p>
              </div>
            </div>
          </div>
        )}
      </DetailSheet>
    </div>
  );
}
