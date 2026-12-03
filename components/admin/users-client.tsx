"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RiCheckboxCircleLine,
  RiCloseLine,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeLine,
  RiFileCopyLine,
  RiForbidLine,
  RiGroupFill,
  RiGroupLine,
  RiHistoryLine,
  RiKey2Line,
  RiLayoutGridLine,
  RiLogoutBoxRLine,
  RiMore2Fill,
  RiShieldUserFill,
  RiStethoscopeFill,
  RiTableLine,
  RiUserHeartFill,
} from "@remixicon/react";
import { ADMIN_ROLE_LABELS } from "@/core/rbac/permissions";
import { ROLES, type AppRole } from "@/core/rbac/roles";
import type {
  PaginatedUsersResult,
  PlatformUserEntity,
  UserSessionEntity,
  UserSortOption,
} from "@/modules/users/users.types";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import {
  Dropdown,
  DropdownDivider,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from "@/components/base/dropdown/dropdown";
import { Input } from "@/components/base/input/input";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { Pagination } from "@/components/base/pagination/pagination";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Spinner } from "@/components/base/spinner/spinner";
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
import {
  ActivitySheet,
  type ActivitySheetTarget,
} from "@/components/admin/activity-sheet";
import { useDebouncedValue } from "@/hooks/use-debounced-value";

interface UsersClientProps {
  initialData: PaginatedUsersResult;
  currentUserId: string;
  canDelete: boolean;
}

const ROLE_CHIP_COLORS: Record<AppRole, "lime" | "blue" | "purple"> = {
  user: "blue",
  doctor: "lime",
  admin: "purple",
};

export function UsersClient({
  initialData,
  currentUserId,
  canDelete,
}: UsersClientProps) {
  const [data, setData] = useState<PaginatedUsersResult>(initialData);
  const [loading, setLoading] = useState(false);

  // Server-side query state
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, isDebouncing] = useDebouncedValue(
    searchInput.trim(),
    350
  );
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [sort, setSort] = useState<UserSortOption>("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // View switch & selection
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [bulkSuspending, setBulkSuspending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: "single"; user: PlatformUserEntity }
    | { type: "bulk"; ids: string[] }
    | null
  >(null);
  const [confirmDeleting, setConfirmDeleting] = useState(false);
  const [detailUser, setDetailUser] = useState<PlatformUserEntity | null>(null);
  const [sessions, setSessions] = useState<UserSessionEntity[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(
    null
  );
  const [editUser, setEditUser] = useState<PlatformUserEntity | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [activityTarget, setActivityTarget] =
    useState<ActivitySheetTarget | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);

  const isFirstRender = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  const fetchUsers = useCallback(
    async (
      targetPage: number,
      targetLimit: number,
      targetQuery: string,
      targetRole: string,
      targetSort: UserSortOption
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
        if (targetRole && targetRole !== "all") {
          sp.set("role", targetRole);
        }

        const res = await fetch(`/api/v1/admin/users?${sp.toString()}`, {
          signal: controller.signal,
        });
        const json = (await res.json()) as {
          success: boolean;
          data?: PaginatedUsersResult;
          error?: { message: string };
        };
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error?.message || "Failed to load accounts");
        }
        setData(json.data);
        setSelectedIds(new Set());
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        toast.error(
          err instanceof Error ? err.message : "Failed to load accounts"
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
    void fetchUsers(1, limit, debouncedSearch, roleFilter, sort);
  }, [debouncedSearch, roleFilter, sort, limit, fetchUsers]);

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    void fetchUsers(nextPage, limit, debouncedSearch, roleFilter, sort);
  }

  const selectableIds = data.items
    .filter((u) => u.id !== currentUserId)
    .map((u) => u.id);
  const selectedOnPage = selectableIds.filter((id) =>
    selectedIds.has(id)
  ).length;
  const allSelected =
    selectableIds.length > 0 && selectedOnPage === selectableIds.length;
  const someSelected =
    selectedOnPage > 0 && selectedOnPage < selectableIds.length;

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const id of selectableIds) next.delete(id);
      } else {
        for (const id of selectableIds) next.add(id);
      }
      return next;
    });
  }

  function toggleSelectOne(id: string) {
    if (id === currentUserId) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleToggleSuspended(user: PlatformUserEntity) {
    const nextSuspended = !user.suspended;
    setTogglingId(user.id);
    try {
      const res = await fetch(`/api/v1/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suspended: nextSuspended }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: PlatformUserEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update account status");
      }
      setData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === user.id ? json.data! : item
        ),
      }));
      toast.success(
        nextSuspended
          ? `${user.name}'s account has been suspended`
          : `${user.name}'s account has been activated`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Status update failed"
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function handleBulkSuspend() {
    const ids = Array.from(selectedIds).filter((id) => id !== currentUserId);
    if (ids.length === 0) return;
    setBulkSuspending(true);
    try {
      const results = await Promise.all(
        ids.map((id) =>
          fetch(`/api/v1/admin/users/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ suspended: true }),
          })
        )
      );
      const okCount = results.filter((r) => r.ok).length;
      if (okCount === 0) {
        throw new Error("Failed to suspend selected accounts");
      }
      toast.success(
        `Suspended ${okCount} ${okCount === 1 ? "account" : "accounts"}`
      );
      setSelectedIds(new Set());
      void fetchUsers(page, limit, debouncedSearch, roleFilter, sort);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk suspend failed");
    } finally {
      setBulkSuspending(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setConfirmDeleting(true);
    try {
      if (deleteTarget.type === "single") {
        const id = deleteTarget.user.id;
        setDeletingId(id);
        const res = await fetch(`/api/v1/admin/users/${id}`, {
          method: "DELETE",
        });
        const json = (await res.json()) as {
          success: boolean;
          error?: { message: string };
        };
        if (!res.ok || !json.success) {
          throw new Error(json.error?.message || "Failed to delete account");
        }
        toast.success(`${deleteTarget.user.name} removed`);
        const nextPage =
          data.items.length === 1 && page > 1 ? page - 1 : page;
        setPage(nextPage);
        setDeleteTarget(null);
        void fetchUsers(nextPage, limit, debouncedSearch, roleFilter, sort);
      } else {
        const ids = deleteTarget.ids.filter((id) => id !== currentUserId);
        const results = await Promise.all(
          ids.map((id) =>
            fetch(`/api/v1/admin/users/${id}`, { method: "DELETE" })
          )
        );
        const failed = results.filter((r) => !r.ok).length;
        if (failed === results.length) {
          throw new Error("Failed to delete selected accounts");
        }
        toast.success(
          failed > 0
            ? `Deleted ${results.length - failed} accounts (${failed} failed)`
            : `Deleted ${results.length} ${results.length === 1 ? "account" : "accounts"}`
        );
        setSelectedIds(new Set());
        setDeleteTarget(null);
        const remaining = data.items.length - (results.length - failed);
        const nextPage = remaining <= 0 && page > 1 ? page - 1 : page;
        setPage(nextPage);
        void fetchUsers(nextPage, limit, debouncedSearch, roleFilter, sort);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
      setConfirmDeleting(false);
    }
  }

  async function openAccountDetails(user: PlatformUserEntity) {
    setDetailUser(user);
    setSessions([]);
    setLoadingSessions(true);
    try {
      const res = await fetch(`/api/v1/admin/users/${user.id}/sessions`);
      const json = (await res.json()) as {
        success: boolean;
        data?: UserSessionEntity[];
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to load sessions");
      }
      setSessions(json.data);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load active sessions"
      );
    } finally {
      setLoadingSessions(false);
    }
  }

  async function handleRevokeSession(userId: string, sessionId?: string) {
    setRevokingSessionId(sessionId ?? "__all__");
    try {
      const url = sessionId
        ? `/api/v1/admin/users/${userId}/sessions?sessionId=${encodeURIComponent(sessionId)}`
        : `/api/v1/admin/users/${userId}/sessions`;
      const res = await fetch(url, { method: "DELETE" });
      const json = (await res.json()) as {
        success: boolean;
        data?: { revokedCount: number };
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to revoke session");
      }
      if (sessionId) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        toast.success("Session revoked");
      } else {
        setSessions([]);
        toast.success(
          `Revoked ${json.data?.revokedCount ?? 0} active ${
            (json.data?.revokedCount ?? 0) === 1 ? "session" : "sessions"
          }`
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Revoke failed");
    } finally {
      setRevokingSessionId(null);
    }
  }

  async function handleCopy(value: string | undefined, label: string) {
    if (!value) {
      toast.error(`No ${label.toLowerCase()} available to copy`);
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  }

  function openEditUser(user: PlatformUserEntity) {
    setEditUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditPhone(user.phone ?? "");
  }

  async function handleSaveEditUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editUser) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/v1/admin/users/${editUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          email: editEmail.trim(),
          phone: editPhone.trim() || undefined,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: PlatformUserEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update user");
      }
      setData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === editUser.id ? json.data! : item
        ),
      }));
      if (detailUser?.id === editUser.id) {
        setDetailUser(json.data);
      }
      toast.success("User account updated");
      setEditUser(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSendPasswordReset(user: PlatformUserEntity) {
    setResettingId(user.id);
    try {
      const res = await fetch(`/api/v1/admin/users/${user.id}/password-reset`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { emailMasked?: string };
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to send password reset");
      }
      toast.success(
        `Password reset email sent to ${json.data?.emailMasked || user.email}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to send password reset"
      );
    } finally {
      setResettingId(null);
    }
  }

  function renderActionsMenu(user: PlatformUserEntity) {
    const isSelf = user.id === currentUserId;
    const isBusy =
      deletingId === user.id ||
      togglingId === user.id ||
      resettingId === user.id;

    return (
      <Dropdown>
        <DropdownTrigger
          aria-label={`Actions for ${user.name}`}
          isDisabled={isBusy}
          className="inline-flex size-8 items-center justify-center rounded-full text-foreground-icon-secondary hover:bg-background-tertiary-hover hover:text-foreground-icon-primary transition-colors disabled:opacity-40"
        >
          <RiMore2Fill className="size-4" />
        </DropdownTrigger>
        <DropdownPopover
          aria-label="Account actions"
          placement="bottom end"
          variant="compact"
          className="w-56"
        >
          <DropdownItem
            onSelect={() => void openAccountDetails(user)}
            className="flex items-center gap-2"
          >
            <RiEyeLine className="size-4 shrink-0" />
            <span>View Details</span>
          </DropdownItem>
          {canDelete && (
            <DropdownItem
              onSelect={() => openEditUser(user)}
              className="flex items-center gap-2"
            >
              <RiEditLine className="size-4 shrink-0" />
              <span>Edit User</span>
            </DropdownItem>
          )}
          <DropdownDivider />
          <DropdownItem
            onSelect={() => void handleCopy(user.email, "Email")}
            className="flex items-center gap-2"
          >
            <RiFileCopyLine className="size-4 shrink-0" />
            <span>Copy Email</span>
          </DropdownItem>
          <DropdownItem
            onSelect={() => void handleCopy(user.phone, "Phone")}
            className="flex items-center gap-2"
          >
            <RiFileCopyLine className="size-4 shrink-0" />
            <span>Copy Phone</span>
          </DropdownItem>
          <DropdownDivider />
          <DropdownItem
            onSelect={() =>
              setActivityTarget({
                name: user.name,
                queryId: user.id,
                subtitle: `${user.role} • ${user.email}`,
              })
            }
            className="flex items-center gap-2"
          >
            <RiHistoryLine className="size-4 shrink-0" />
            <span>View Activity</span>
          </DropdownItem>
          {canDelete && (
            <>
              <DropdownDivider />
              <DropdownItem
                onSelect={() => void handleSendPasswordReset(user)}
                className="flex items-center gap-2"
              >
                <RiKey2Line className="size-4 shrink-0" />
                <span>Send Password Reset</span>
              </DropdownItem>
            </>
          )}
          {canDelete && !isSelf && (
            <>
              <DropdownDivider />
              <DropdownItem
                onSelect={() => handleToggleSuspended(user)}
                className="flex items-center gap-2"
              >
                {user.suspended ? (
                  <>
                    <RiCheckboxCircleLine className="size-4 text-status-lime-text shrink-0" />
                    <span>Activate Account</span>
                  </>
                ) : (
                  <>
                    <RiForbidLine className="size-4 text-status-orange-text shrink-0" />
                    <span>Suspend Account</span>
                  </>
                )}
              </DropdownItem>
              <DropdownItem
                onSelect={() => setDeleteTarget({ type: "single", user })}
                className="flex items-center gap-2 text-text-error-primary"
              >
                <RiDeleteBinLine className="size-4 shrink-0" />
                <span>Delete Account</span>
              </DropdownItem>
            </>
          )}
        </DropdownPopover>
      </Dropdown>
    );
  }

  const statsCards: Stat[] = [
    {
      icon: RiGroupFill,
      label: "Total Accounts",
      value: data.stats.totalUsers.toLocaleString(),
      delta: "All Panels",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Registered platform accounts",
    },
    {
      icon: RiUserHeartFill,
      label: "Patients",
      value: data.stats.patientsCount.toLocaleString(),
      delta: "user",
      deltaColor: "lime",
      tone: "blue",
      caption: "Flutter patient app users",
    },
    {
      icon: RiStethoscopeFill,
      label: "Doctors",
      value: data.stats.doctorsCount.toLocaleString(),
      delta: "doctor",
      deltaColor: "lime",
      tone: "orange",
      caption: "Verified medical accounts",
    },
    {
      icon: RiShieldUserFill,
      label: "Admins",
      value: data.stats.adminsCount.toLocaleString(),
      delta: "RBAC",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Web console administrators",
    },
  ];

  const startIndex = data.total === 0 ? 0 : (data.page - 1) * data.limit + 1;
  const endIndex = Math.min(data.page * data.limit, data.total);

  return (
    <div className="w-full space-y-6 pb-12">
      {/* 1. Pinned Header */}
      <PageHeader
        title="Platform Users"
        subtitle="View all registered accounts across Admin Web, Flutter Patient, and Flutter Doctor panels."
      />

      {/* 2. Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Platform Users" },
        ]}
      />

      {/* 3. Stats Cards */}
      <StatCards variant="footer" stats={statsCards} />

      {/* 4. Unified BoardUI Table/Grid Card with Search, Filter, Sort, Switch & Pagination */}
      <div className="w-full rounded-3xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 flex flex-col gap-4 shadow-xs">
        {/* Card Top Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <p className="text-caption-1-regular text-text-tertiary">
              Total Results
            </p>
            <p className="text-body-medium font-semibold text-text-primary">
              {data.total.toLocaleString()}{" "}
              {data.total === 1 ? "account" : "accounts"}
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <SearchField
              aria-label="Search accounts"
              placeholder="Search name or email..."
              value={searchInput}
              onChange={setSearchInput}
              isLoading={isDebouncing || loading}
              className="w-full sm:w-64"
            />

            <Select
              aria-label="Filter by role"
              selectedKey={roleFilter}
              onSelectionChange={(k) => setRoleFilter(String(k) || "all")}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[160px] justify-between"
            >
              <SelectItem id="all">All Roles</SelectItem>
              <SelectItem id={ROLES.USER}>Patients (user)</SelectItem>
              <SelectItem id={ROLES.DOCTOR}>Doctors (doctor)</SelectItem>
              <SelectItem id={ROLES.ADMIN}>Admins (admin)</SelectItem>
            </Select>

            <Select
              aria-label="Sort accounts"
              selectedKey={sort}
              onSelectionChange={(k) =>
                setSort((String(k) as UserSortOption) || "newest")
              }
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[155px] justify-between"
            >
              <SelectItem id="newest">Newest First</SelectItem>
              <SelectItem id="oldest">Oldest First</SelectItem>
              <SelectItem id="name_asc">Name (A-Z)</SelectItem>
              <SelectItem id="role_asc">Panel Role</SelectItem>
            </Select>

            <PillTabList
              aria-label="View mode"
              className="shrink-0"
            >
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

        {/* Table or Grid View with Skeleton Loader */}
        {viewMode === "table" ? (
          <div className="rounded-2xl border border-separator-border overflow-hidden">
            {loading ? (
              <div aria-busy="true" className="space-y-2 p-3">
                {Array.from({ length: Math.min(limit, 8) }).map((_, idx) => (
                  <div
                    key={`skeleton-user-${idx}`}
                    className="flex items-center justify-between gap-4 border-b border-separator-border py-3.5 px-2 last:border-b-0"
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton shape="circle" className="size-10 shrink-0" />
                      <div className="space-y-1.5">
                        <Skeleton shape="text" className="h-4 w-36" />
                        <Skeleton shape="text" className="h-3 w-44 opacity-60" />
                      </div>
                    </div>
                    <Skeleton shape="rect" className="h-6 w-20 rounded-md" />
                    <Skeleton shape="rect" className="h-6 w-24 rounded-md" />
                    <Skeleton shape="text" className="h-4 w-24" />
                    <Skeleton shape="text" className="h-4 w-20" />
                    {canDelete && (
                      <Skeleton shape="circle" className="size-8 shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <Table
                aria-label="Platform users table"
                size="md"
                selectionMode="multiple"
                selectedKeys={selectedIds}
                onSelectionChange={(keys) => {
                  if (keys === "all") {
                    setSelectedIds(new Set(selectableIds));
                  } else {
                    const next = new Set(Array.from(keys, String));
                    next.delete(currentUserId);
                    setSelectedIds(next);
                  }
                }}
              >
                <TableHeader>
                  <TableColumn className="w-10">
                    <Checkbox
                      slot="selection"
                      aria-label="Select all accounts"
                    />
                  </TableColumn>
                  <TableColumn isRowHeader>Account</TableColumn>
                  <TableColumn>Panel Role</TableColumn>
                  <TableColumn>Admin RBAC</TableColumn>
                  <TableColumn>Status</TableColumn>
                  <TableColumn>Joined</TableColumn>
                  <TableColumn>Actions</TableColumn>
                </TableHeader>
                <TableBody
                  items={data.items}
                  renderEmptyState={() => (
                    <div className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto gap-2">
                        <div className="size-12 rounded-2xl bg-background-tertiary-default flex items-center justify-center text-text-tertiary">
                          <RiGroupLine className="size-6" />
                        </div>
                        <span className="text-body-medium font-semibold text-text-primary">
                          No accounts found
                        </span>
                        <p className="text-body-2-regular text-text-secondary">
                          No accounts matched your active search or role filter.
                        </p>
                      </div>
                    </div>
                  )}
                >
                  {(u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <Checkbox
                          slot="selection"
                          isDisabled={u.id === currentUserId}
                          aria-label={`Select ${u.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3.5">
                          <Avatar
                            size="lg"
                            src={u.image || undefined}
                            initials={u.name.slice(0, 2).toUpperCase()}
                            className="size-11 text-body-medium ring-1 ring-separator-border"
                          />
                          <div className="min-w-0">
                            <div className="text-body-medium font-medium text-text-primary">
                              {u.name}
                            </div>
                            <div className="text-caption-1-regular text-text-tertiary">
                              {u.email}
                              {u.phone ? ` • ${u.phone}` : ""}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Chip color={ROLE_CHIP_COLORS[u.role]} variant="bold">
                          {u.role}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        {u.adminRole ? (
                          <Chip color="purple" variant="subtle">
                            {ADMIN_ROLE_LABELS[u.adminRole]}
                          </Chip>
                        ) : (
                          <span className="text-caption-1-regular text-text-tertiary">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip
                          color={u.suspended ? "rose" : "lime"}
                          variant="bold"
                        >
                          {u.suspended ? "Suspended" : "Active"}
                        </Chip>
                      </TableCell>
                      <TableCell className="text-caption-1-regular text-text-secondary">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>{renderActionsMenu(u)}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        ) : (
          <div>
            {loading ? (
              <div
                aria-busy="true"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {Array.from({ length: Math.min(limit, 6) }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-separator-border p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton shape="circle" className="size-11 shrink-0" />
                      <div className="space-y-1.5 flex-1">
                        <Skeleton shape="text" className="h-4 w-32" />
                        <Skeleton shape="text" className="h-3 w-40" />
                      </div>
                    </div>
                    <Skeleton shape="rect" className="h-6 w-28 rounded-full" />
                    <div className="flex justify-between pt-2">
                      <Skeleton shape="text" className="h-4 w-20" />
                      <Skeleton shape="text" className="h-4 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            ) : data.items.length === 0 ? (
              <div className="py-12 text-center">
                <div className="flex flex-col items-center justify-center max-w-sm mx-auto gap-2">
                  <div className="size-12 rounded-2xl bg-background-tertiary-default flex items-center justify-center text-text-tertiary">
                    <RiGroupLine className="size-6" />
                  </div>
                  <span className="text-body-medium font-semibold text-text-primary">
                    No accounts found
                  </span>
                  <p className="text-body-2-regular text-text-secondary">
                    No accounts matched your active search or role filter.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <Checkbox
                    isSelected={allSelected}
                    isIndeterminate={someSelected}
                    onChange={toggleSelectAll}
                    size="sm"
                  >
                    <span className="text-caption-1-medium text-text-secondary">
                      {allSelected
                        ? "All selected on this page"
                        : someSelected
                          ? `${selectedOnPage} selected on this page`
                          : "Select all on this page"}
                    </span>
                  </Checkbox>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.items.map((u) => {
                    const isSelf = u.id === currentUserId;
                    const isChecked = selectedIds.has(u.id);
                    return (
                      <div
                        key={u.id}
                        className={`flex flex-col justify-between gap-4 rounded-2xl border bg-background-tertiary-default p-4 transition-colors ${
                          isChecked
                            ? "border-accent-500/70 ring-1 ring-accent-500/30"
                            : "border-separator-border"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <Checkbox
                              aria-label={`Select ${u.name}`}
                              isDisabled={isSelf}
                              isSelected={isChecked}
                              onChange={() => toggleSelectOne(u.id)}
                            />
                            <Avatar
                              size="lg"
                              src={u.image || undefined}
                              initials={u.name.slice(0, 2).toUpperCase()}
                              className="size-14 text-title-2-semibold ring-1 ring-separator-border"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-body-medium font-semibold text-text-primary">
                                {u.name}
                              </p>
                              <p className="truncate text-caption-1-regular text-text-tertiary">
                                {u.email}
                              </p>
                              {u.phone && (
                                <p className="text-caption-1-regular text-text-tertiary">
                                  {u.phone}
                                </p>
                              )}
                            </div>
                          </div>
                          {renderActionsMenu(u)}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Chip color={ROLE_CHIP_COLORS[u.role]} variant="bold">
                            {u.role}
                          </Chip>
                          <Chip
                            color={u.suspended ? "rose" : "lime"}
                            variant="bold"
                          >
                            {u.suspended ? "Suspended" : "Active"}
                          </Chip>
                          {u.adminRole && (
                            <Chip color="purple" variant="subtle">
                              {ADMIN_ROLE_LABELS[u.adminRole]}
                            </Chip>
                          )}
                        </div>

                        <div className="flex items-center justify-between border-t border-separator-border pt-3 text-caption-1-regular text-text-secondary">
                          <span>Joined</span>
                          <span>
                            {new Date(u.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Pagination & Per-page Controls */}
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
              onSelectionChange={(k) => setLimit(Number(k) || 10)}
              size="sm"
              triggerClassName="rounded-full px-3 min-w-[95px] justify-between"
            >
              <SelectItem id="10">10 / page</SelectItem>
              <SelectItem id="25">25 / page</SelectItem>
              <SelectItem id="50">50 / page</SelectItem>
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

      {/* Floating Bulk Action Bar */}
      {selectedIds.size > 0 && canDelete && (
        <div
          role="region"
          aria-label="Bulk selection actions"
          className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-separator-border bg-background-secondary-default/95 px-4 py-2.5 shadow-xl backdrop-blur-md"
        >
          <span className="text-body-medium font-semibold text-text-primary whitespace-nowrap pl-1">
            {selectedIds.size} selected
          </span>

          <div className="h-4 w-px bg-separator-border" aria-hidden />

          <Button
            type="button"
            variant="secondary"
            size="small"
            leadingIcon={RiForbidLine}
            disabled={bulkSuspending || confirmDeleting}
            onClick={handleBulkSuspend}
            className="rounded-full px-3.5"
          >
            {bulkSuspending ? "Suspending..." : "Suspend"}
          </Button>

          <Button
            type="button"
            variant="danger"
            size="small"
            leadingIcon={RiDeleteBinLine}
            disabled={bulkSuspending || confirmDeleting}
            onClick={() =>
              setDeleteTarget({ type: "bulk", ids: Array.from(selectedIds) })
            }
            className="rounded-full px-3.5"
          >
            Delete
          </Button>

          <IconButton
            icon={RiCloseLine}
            size="small"
            aria-label="Clear selection"
            onClick={() => setSelectedIds(new Set())}
          />
        </div>
      )}

      {/* Delete Confirmation Modal (Single & Bulk) */}
      <Modal
        isOpen={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !confirmDeleting) setDeleteTarget(null);
        }}
        size="sm"
        isDismissable={!confirmDeleting}
      >
        <ModalHeader
          title={
            deleteTarget?.type === "bulk"
              ? `Delete ${deleteTarget.ids.length} ${deleteTarget.ids.length === 1 ? "Account" : "Accounts"}?`
              : "Delete Account?"
          }
          className="border-b border-separator-border pb-3"
        />
        <ModalBody className="py-4">
          <p className="text-body-regular text-text-secondary">
            {deleteTarget?.type === "bulk"
              ? `Are you sure you want to permanently delete ${deleteTarget.ids.length} selected ${deleteTarget.ids.length === 1 ? "account" : "accounts"}? Their sessions and login access will be removed and cannot be recovered.`
              : `Are you sure you want to permanently delete ${deleteTarget?.user.name ?? "this account"}? Their sessions and login access will be removed and cannot be recovered.`}
          </p>
        </ModalBody>
        <ModalFooter className="border-t border-separator-border pt-3">
          <Button
            type="button"
            variant="secondary"
            disabled={confirmDeleting}
            onClick={() => setDeleteTarget(null)}
            className="rounded-full px-4"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={confirmDeleting}
            onClick={handleConfirmDelete}
            className="rounded-full px-5"
          >
            {confirmDeleting ? (
              <span className="inline-flex items-center gap-2">
                <Spinner size="sm" />
                Deleting...
              </span>
            ) : (
              "Confirm Delete"
            )}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Account Details & Active Sessions Sheet (Right sheet on md+, Modal on mobile) */}
      <DetailSheet
        isOpen={detailUser !== null}
        onOpenChange={(open) => {
          if (!open) setDetailUser(null);
        }}
        title={detailUser?.name ?? "Account Details"}
        subtitle={detailUser?.email}
        footer={
          <Button
            type="button"
            variant="primary"
            size="small"
            onClick={() => setDetailUser(null)}
            className="rounded-full px-4"
          >
            Close
          </Button>
        }
      >
        {detailUser && (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <Avatar
                size="lg"
                src={detailUser.image || undefined}
                initials={detailUser.name.slice(0, 2).toUpperCase()}
                className="size-16 text-title-2-semibold ring-1 ring-separator-border"
              />
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip color={ROLE_CHIP_COLORS[detailUser.role]} variant="bold">
                    {detailUser.role}
                  </Chip>
                  <Chip
                    color={detailUser.suspended ? "rose" : "lime"}
                    variant="bold"
                  >
                    {detailUser.suspended ? "Suspended" : "Active"}
                  </Chip>
                  {detailUser.adminRole && (
                    <Chip color="purple" variant="subtle">
                      {ADMIN_ROLE_LABELS[detailUser.adminRole]}
                    </Chip>
                  )}
                </div>
                <p className="truncate font-mono text-caption-1-regular text-text-tertiary">
                  ID: {detailUser.id}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4 text-body-regular">
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Phone
                </p>
                <p className="text-body-medium text-text-primary mt-0.5">
                  {detailUser.phone || "—"}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Joined
                </p>
                <p className="text-body-medium text-text-primary mt-0.5">
                  {new Date(detailUser.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-body-medium font-semibold text-text-primary">
                    Active Sessions
                  </h3>
                  <p className="text-caption-1-regular text-text-tertiary">
                    Signed-in devices and Better Auth sessions for this account.
                  </p>
                </div>
                {canDelete &&
                  sessions.length > 0 &&
                  detailUser.id !== currentUserId && (
                    <Button
                      type="button"
                      variant="danger"
                      size="xs"
                      leadingIcon={RiLogoutBoxRLine}
                      disabled={revokingSessionId !== null}
                      onClick={() => handleRevokeSession(detailUser.id)}
                      className="rounded-full px-3 shrink-0"
                    >
                      {revokingSessionId === "__all__"
                        ? "Revoking..."
                        : "Revoke All"}
                    </Button>
                  )}
              </div>

              {loadingSessions ? (
                <div className="space-y-2">
                  <Skeleton shape="rect" className="h-16 w-full rounded-2xl" />
                  <Skeleton shape="rect" className="h-16 w-full rounded-2xl" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="rounded-2xl border border-separator-border bg-background-tertiary-default p-4 text-center text-body-regular text-text-tertiary">
                  No active sessions found.
                </div>
              ) : (
                <div className="space-y-2">
                  {sessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-3.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-caption-1-semibold text-text-primary">
                            {s.tokenPreview}
                          </span>
                          {s.ipAddress && (
                            <Chip color="neutral" variant="caption">
                              {s.ipAddress}
                            </Chip>
                          )}
                        </div>
                        <p className="truncate text-caption-1-regular text-text-tertiary">
                          {s.userAgent || "Unknown client"}
                        </p>
                        <p className="text-caption-2-regular text-text-tertiary">
                          Created {new Date(s.createdAt).toLocaleString()} •
                          Expires {new Date(s.expiresAt).toLocaleDateString()}
                        </p>
                      </div>

                      {canDelete && detailUser.id !== currentUserId && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          disabled={revokingSessionId !== null}
                          onClick={() =>
                            handleRevokeSession(detailUser.id, s.id)
                          }
                          className="rounded-full px-3 shrink-0"
                        >
                          {revokingSessionId === s.id
                            ? "Revoking..."
                            : "Revoke"}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DetailSheet>

      {/* Edit User Modal */}
      <Modal
        isOpen={editUser !== null}
        onOpenChange={(open) => {
          if (!open && !savingEdit) setEditUser(null);
        }}
        size="sm"
        isDismissable={!savingEdit}
      >
        <form onSubmit={handleSaveEditUser}>
          <ModalHeader
            title="Edit User"
            className="border-b border-separator-border pb-3"
          />
          <ModalBody className="space-y-4 py-4">
            <Input
              label="Full Name"
              value={editName}
              onChange={setEditName}
              placeholder="Full Name"
              isRequired
            />
            <Input
              label="Email Address"
              type="email"
              value={editEmail}
              onChange={setEditEmail}
              placeholder="user@example.com"
              isRequired
            />
            <Input
              label="Phone Number"
              value={editPhone}
              onChange={setEditPhone}
              placeholder="+8801..."
            />
          </ModalBody>
          <ModalFooter className="border-t border-separator-border pt-3">
            <Button
              type="button"
              variant="secondary"
              disabled={savingEdit}
              onClick={() => setEditUser(null)}
              className="rounded-full px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={savingEdit}
              className="rounded-full px-5"
            >
              {savingEdit ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size="sm" />
                  Saving...
                </span>
              ) : (
                "Save Changes"
              )}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <ActivitySheet
        target={activityTarget}
        onClose={() => setActivityTarget(null)}
      />
    </div>
  );
}
