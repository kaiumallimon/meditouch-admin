"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  RiAlarmWarningFill,
  RiAlarmWarningLine,
  RiCheckboxCircleFill,
  RiCheckboxCircleLine,
  RiExternalLinkLine,
  RiEyeLine,
  RiFileCopyLine,
  RiLayoutGridLine,
  RiMapPin2Fill,
  RiMapPinLine,
  RiPhoneLine,
  RiPulseLine,
  RiRefreshLine,
  RiTableLine,
  RiTimeLine,
} from "@remixicon/react";
import type { EmergencyEntity } from "@/modules/emergencies/emergencies.types";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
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

const POLL_INTERVAL_MS = 5000;

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildOsmEmbedUrl(lat: number, lng: number): string {
  const delta = 0.008;
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta].join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}

export function EmergenciesClient({
  initialItems,
}: {
  initialItems: EmergencyEntity[];
}) {
  const [items, setItems] = useState<EmergencyEntity[]>(initialItems);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "done">("all");
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [selectedRequest, setSelectedRequest] = useState<EmergencyEntity | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date>(() => new Date());

  const knownPendingIdsRef = useRef<Set<string>>(
    new Set(initialItems.filter((i) => i.status === "pending").map((i) => i.id))
  );

  const fetchLatest = useCallback(async (showSpinner = false) => {
    if (showSpinner) setSyncing(true);
    try {
      const res = await fetch("/api/v1/admin/emergencies", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        success: boolean;
        data?: { items: EmergencyEntity[] };
      };
      if (!json.success || !json.data?.items) return;

      const nextItems = json.data.items;
      const newlyArrived = nextItems.filter(
        (item) =>
          item.status === "pending" && !knownPendingIdsRef.current.has(item.id)
      );

      if (newlyArrived.length > 0) {
        for (const item of newlyArrived) {
          knownPendingIdsRef.current.add(item.id);
        }
        const first = newlyArrived[0];
        toast.warning(
          newlyArrived.length === 1
            ? `New Emergency SOS from ${first.userName} (${first.service})`
            : `${newlyArrived.length} new Emergency SOS requests received`
        );
      }

      setItems(nextItems);
      setSelectedRequest((prev) =>
        prev ? nextItems.find((i) => i.id === prev.id) ?? prev : null
      );
      setLastSyncedAt(new Date());
    } catch {
      // Silent retry on next poll interval
    } finally {
      if (showSpinner) setSyncing(false);
    }
  }, []);

  // Vercel-compatible realtime polling (pauses when tab is hidden)
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchLatest(false);
      }
    }, POLL_INTERVAL_MS);

    function onVisibilityChange() {
      if (document.visibilityState === "visible") {
        void fetchLatest(false);
      }
    }

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [fetchLatest]);

  async function handleMarkDone(id: string) {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/v1/admin/emergencies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "done" }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: EmergencyEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Update failed");
      }
      setItems((prev) => prev.map((it) => (it.id === id ? json.data! : it)));
      setSelectedRequest((prev) => (prev?.id === id ? json.data! : prev));
      toast.success("Emergency request marked as resolved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setUpdatingId(null);
    }
  }

  function copyCoords(lat: number, lng: number) {
    const text = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    void navigator.clipboard?.writeText(text);
    toast.success(`Copied coordinates: ${text}`);
  }

  const serviceOptions = useMemo(() => {
    const set = new Set(items.map((i) => i.service).filter(Boolean));
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (serviceFilter !== "all" && item.service !== serviceFilter) return false;
      if (!q) return true;
      return (
        item.userName.toLowerCase().includes(q) ||
        item.userEmail.toLowerCase().includes(q) ||
        item.userPhone.toLowerCase().includes(q) ||
        item.service.toLowerCase().includes(q) ||
        `${item.location.lat},${item.location.lng}`.includes(q)
      );
    });
  }, [items, search, statusFilter, serviceFilter]);

  const totalCount = items.length;
  const pendingCount = items.filter((i) => i.status === "pending").length;
  const doneCount = items.filter((i) => i.status === "done").length;
  const resolutionRate =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 100;

  const statsCards: Stat[] = [
    {
      icon: RiAlarmWarningFill,
      label: "Total SOS Requests",
      value: totalCount.toString(),
      delta: "All Time",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Emergency dispatches logged",
    },
    {
      icon: RiTimeLine,
      label: "Pending Dispatch",
      value: pendingCount.toString(),
      delta: pendingCount > 0 ? "Active" : "Clear",
      deltaColor: pendingCount > 0 ? "rose" : "lime",
      tone: "orange",
      caption: "Awaiting immediate attention",
    },
    {
      icon: RiCheckboxCircleFill,
      label: "Resolved Cases",
      value: doneCount.toString(),
      delta: `${resolutionRate}%`,
      deltaColor: "lime",
      tone: "emerald",
      caption: "Completed emergency responses",
    },
    {
      icon: RiMapPin2Fill,
      label: "Live Feed Sync",
      value: "5s",
      delta: "Realtime",
      deltaColor: "lime",
      tone: "blue",
      caption: `Last synced ${lastSyncedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`,
    },
  ];

  return (
    <div className="w-full space-y-6 pb-12">
      {/* 1. Page Header & Breadcrumbs */}
      <PageHeader
        title="Emergency Requests"
        subtitle="Real-time SOS dispatch feed with pinpoint GPS coordinates and live status tracking."
        actions={
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-status-lime-text/20 bg-status-lime-bg px-3 py-1.5 text-caption-1-semibold text-status-lime-text">
              <span className="size-2 rounded-full bg-status-lime-text animate-pulse" />
              Live · 5s
            </span>
            <Button
              size="small"
              variant="secondary"
              onClick={() => void fetchLatest(true)}
              disabled={syncing}
              className="rounded-full"
            >
              <RiRefreshLine className={`size-4 mr-1.5 ${syncing ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        }
      />

      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Emergency Requests" },
        ]}
      />

      {/* 2. KPI Stat Cards */}
      <StatCards variant="footer" stats={statsCards} />

      {/* 3. Unified BoardUI Table/Grid Card */}
      <div className="w-full rounded-3xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 flex flex-col gap-4 shadow-xs">
        {/* Card Top Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-caption-1-regular text-text-tertiary">
                Filtered Requests
              </p>
              <p className="text-body-medium font-semibold text-text-primary">
                {filtered.length}{" "}
                {filtered.length === 1 ? "request" : "requests"}
              </p>
            </div>

            <PillTabList className="ml-0 sm:ml-2">
              <PillTab
                variant="gray"
                isSelected={statusFilter === "all"}
                onSelect={() => setStatusFilter("all")}
              >
                All ({totalCount})
              </PillTab>
              <PillTab
                variant="gray"
                isSelected={statusFilter === "pending"}
                onSelect={() => setStatusFilter("pending")}
              >
                Pending ({pendingCount})
              </PillTab>
              <PillTab
                variant="gray"
                isSelected={statusFilter === "done"}
                onSelect={() => setStatusFilter("done")}
              >
                Resolved ({doneCount})
              </PillTab>
            </PillTabList>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <Select
              aria-label="Filter by emergency type"
              selectedKey={serviceFilter}
              onSelectionChange={(k) => setServiceFilter(String(k) || "all")}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[165px] justify-between"
            >
              <SelectItem id="all">All Services</SelectItem>
              {serviceOptions.map((srv) => (
                <SelectItem key={srv} id={srv}>
                  {srv}
                </SelectItem>
              ))}
            </Select>

            <SearchField
              aria-label="Search emergencies"
              placeholder="Search name, phone, service..."
              value={search}
              onChange={setSearch}
              className="w-full sm:w-64"
            />

            <div className="flex items-center rounded-full border border-separator-border bg-background-primary-default p-0.5">
              <IconButton
                aria-label="Table view"
                size="small"
                icon={RiTableLine}
                onClick={() => setViewMode("table")}
                className={`rounded-full ${viewMode === "table" ? "bg-background-secondary-default" : "border-transparent shadow-none bg-transparent"}`}
              />
              <IconButton
                aria-label="Grid view"
                size="small"
                icon={RiLayoutGridLine}
                onClick={() => setViewMode("grid")}
                className={`rounded-full ${viewMode === "grid" ? "bg-background-secondary-default" : "border-transparent shadow-none bg-transparent"}`}
              />
            </div>
          </div>
        </div>

        {/* Table or Grid View */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-separator-border py-14 text-center">
            <RiPulseLine className="size-9 text-text-tertiary mb-2" />
            <p className="text-body-medium font-semibold text-text-primary">
              No emergency requests found
            </p>
            <p className="text-caption-1-regular text-text-secondary mt-1">
              Incoming pinpoint SOS alerts from patients will appear here automatically.
            </p>
          </div>
        ) : viewMode === "table" ? (
          <div className="overflow-x-auto rounded-2xl border border-separator-border">
            <Table aria-label="Emergency requests table">
              <TableHeader>
                <TableColumn>Requester</TableColumn>
                <TableColumn>Emergency Type</TableColumn>
                <TableColumn>Pinpoint GPS</TableColumn>
                <TableColumn>Requested</TableColumn>
                <TableColumn>Status</TableColumn>
                <TableColumn className="text-right">Actions</TableColumn>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={item.userImage || undefined}
                          initials={item.userName.slice(0, 2).toUpperCase()}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-text-primary truncate">
                            {item.userName}
                          </p>
                          <p className="text-caption-1-regular text-text-secondary truncate">
                            {item.userPhone || item.userEmail || "No contact"}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Chip
                        color={item.status === "pending" ? "rose" : "neutral"}
                      >
                        <RiAlarmWarningLine className="size-3.5 mr-1" />
                        {item.service}
                      </Chip>
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => setSelectedRequest(item)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-separator-border bg-background-primary-default px-2.5 py-1 text-caption-1-semibold text-text-primary hover:border-border-brand transition-colors"
                      >
                        <RiMapPinLine className="size-3.5 text-text-error-primary" />
                        <span className="tabular-nums">
                          {item.location.lat.toFixed(4)},{" "}
                          {item.location.lng.toFixed(4)}
                        </span>
                      </button>
                    </TableCell>
                    <TableCell>
                      <span className="text-caption-1-regular text-text-secondary">
                        {formatRelativeTime(item.requestTime)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {item.status === "done" ? (
                        <Chip color="lime">
                          <RiCheckboxCircleLine className="size-3.5 mr-1" />
                          Resolved
                        </Chip>
                      ) : (
                        <Chip color="orange">
                          <RiTimeLine className="size-3.5 mr-1" />
                          Pending
                        </Chip>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <IconButton
                          aria-label="Inspect pinpoint location"
                          size="small"
                          icon={RiEyeLine}
                          onClick={() => setSelectedRequest(item)}
                        />
                        {item.status === "pending" && (
                          <Button
                            size="small"
                            variant="primary"
                            disabled={updatingId === item.id}
                            onClick={() => void handleMarkDone(item.id)}
                            className="rounded-full"
                          >
                            {updatingId === item.id ? "Saving..." : "Resolve"}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-separator-border bg-background-primary-default p-4 gap-3 hover:border-border-brand/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={item.userImage || undefined}
                      initials={item.userName.slice(0, 2).toUpperCase()}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-body-medium font-semibold text-text-primary truncate">
                        {item.userName}
                      </p>
                      <p className="text-caption-1-regular text-text-secondary truncate">
                        {item.userPhone || item.userEmail}
                      </p>
                    </div>
                  </div>
                  <Chip
                    color={item.status === "done" ? "lime" : "orange"}
                  >
                    {item.status === "done" ? "Resolved" : "Pending"}
                  </Chip>
                </div>

                <div className="rounded-xl bg-background-secondary-default p-3 space-y-1.5 border border-separator-border">
                  <div className="flex items-center justify-between text-caption-1-semibold">
                    <span className="text-text-error-primary flex items-center gap-1">
                      <RiAlarmWarningLine className="size-3.5" />
                      {item.service}
                    </span>
                    <span className="text-text-tertiary">
                      {formatRelativeTime(item.requestTime)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-caption-1-regular text-text-secondary tabular-nums">
                    <RiMapPinLine className="size-3.5 shrink-0" />
                    <span>
                      {item.location.lat.toFixed(5)},{" "}
                      {item.location.lng.toFixed(5)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => setSelectedRequest(item)}
                    className="flex-1 rounded-full"
                  >
                    <RiMapPinLine className="size-3.5 mr-1.5" />
                    Pinpoint Map
                  </Button>
                  {item.status === "pending" && (
                    <Button
                      size="small"
                      variant="primary"
                      disabled={updatingId === item.id}
                      onClick={() => void handleMarkDone(item.id)}
                      className="flex-1 rounded-full"
                    >
                      {updatingId === item.id ? "Saving..." : "Mark Resolved"}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Pinpoint Location & Dispatch DetailSheet */}
      <DetailSheet
        isOpen={Boolean(selectedRequest)}
        onOpenChange={(open) => {
          if (!open) setSelectedRequest(null);
        }}
        title={selectedRequest?.userName ?? "Emergency Request"}
        subtitle={
          selectedRequest
            ? `${selectedRequest.service} · ${formatRelativeTime(selectedRequest.requestTime)}`
            : undefined
        }
        footer={
          selectedRequest && (
            <div className="flex items-center justify-between gap-3 w-full">
              <a
                href={`https://www.google.com/maps?q=${selectedRequest.location.lat},${selectedRequest.location.lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-caption-1-semibold text-text-brand-primary hover:underline"
              >
                <RiExternalLinkLine className="size-4" />
                Open in Google Maps
              </a>
              {selectedRequest.status === "pending" ? (
                <Button
                  variant="primary"
                  disabled={updatingId === selectedRequest.id}
                  onClick={() => void handleMarkDone(selectedRequest.id)}
                  className="rounded-full"
                >
                  <RiCheckboxCircleLine className="size-4 mr-1.5" />
                  {updatingId === selectedRequest.id
                    ? "Marking Resolved..."
                    : "Mark as Resolved"}
                </Button>
              ) : (
                <Chip color="lime">
                  <RiCheckboxCircleLine className="size-3.5 mr-1" />
                  Resolved
                </Chip>
              )}
            </div>
          )
        }
      >
        {selectedRequest && (
          <div className="space-y-5">
            {/* Requester Info Card */}
            <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 flex items-center gap-3.5">
              <Avatar
                src={selectedRequest.userImage || undefined}
                initials={selectedRequest.userName.slice(0, 2).toUpperCase()}
                size="lg"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-body-medium font-semibold text-text-primary truncate">
                    {selectedRequest.userName}
                  </p>
                  <Chip
                    color={
                      selectedRequest.status === "done" ? "lime" : "orange"
                    }
                  >
                    {selectedRequest.status === "done" ? "Resolved" : "Pending"}
                  </Chip>
                </div>
                {selectedRequest.userEmail && (
                  <p className="text-caption-1-regular text-text-secondary truncate">
                    {selectedRequest.userEmail}
                  </p>
                )}
                {selectedRequest.userPhone && (
                  <p className="inline-flex items-center gap-1 text-caption-1-semibold text-text-primary">
                    <RiPhoneLine className="size-3.5 text-text-secondary" />
                    {selectedRequest.userPhone}
                  </p>
                )}
              </div>
            </div>

            {/* Pinpoint Coordinates + Interactive Map */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-caption-1-semibold text-text-secondary uppercase tracking-wide">
                  Pinpoint GPS Location
                </p>
                <button
                  type="button"
                  onClick={() =>
                    copyCoords(
                      selectedRequest.location.lat,
                      selectedRequest.location.lng
                    )
                  }
                  className="inline-flex items-center gap-1 text-caption-1-semibold text-text-brand-primary hover:underline"
                >
                  <RiFileCopyLine className="size-3.5" />
                  Copy Coords
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-separator-border bg-background-primary-default">
                <iframe
                  title="Emergency pinpoint map"
                  src={buildOsmEmbedUrl(
                    selectedRequest.location.lat,
                    selectedRequest.location.lng
                  )}
                  className="h-64 w-full border-0"
                  loading="lazy"
                />
                <div className="flex items-center justify-between px-3.5 py-2.5 border-t border-separator-border text-caption-1-regular text-text-secondary">
                  <span className="tabular-nums font-medium text-text-primary">
                    {selectedRequest.location.lat.toFixed(6)},{" "}
                    {selectedRequest.location.lng.toFixed(6)}
                  </span>
                  <span>
                    {new Date(selectedRequest.requestTime).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </DetailSheet>
    </div>
  );
}
