"use client";

import { useState } from "react";
import {
  RiAddLine,
  RiDeleteBinLine,
  RiEyeLine,
  RiKey2Fill,
  RiLayoutGridLine,
  RiLockLine,
  RiMailLine,
  RiMore2Fill,
  RiShieldCheckFill,
  RiShieldUserFill,
  RiShieldUserLine,
  RiTableLine,
  RiUserLine,
  RiUserSettingsFill,
} from "@remixicon/react";
import {
  ADMIN_ROLE_LABELS,
  ADMIN_ROLE_PERMISSIONS,
} from "@/core/rbac/permissions";
import { ADMIN_ROLES, type AdminRole } from "@/core/rbac/roles";
import type { PlatformUserEntity } from "@/modules/users/users.types";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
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
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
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
import { useDebouncedValue } from "@/hooks/use-debounced-value";

interface AdminsClientProps {
  initialAdmins: PlatformUserEntity[];
  currentUserId: string;
  canWrite: boolean;
  canDelete: boolean;
}

const ROLE_OPTIONS: AdminRole[] = [
  ADMIN_ROLES.SUPER_ADMIN,
  ADMIN_ROLES.OPERATIONS_ADMIN,
  ADMIN_ROLES.STAFF_ADMIN,
  ADMIN_ROLES.SUPPORT_ADMIN,
];

export function AdminsClient({
  initialAdmins,
  currentUserId,
  canWrite,
  canDelete,
}: AdminsClientProps) {
  const [admins, setAdmins] = useState(initialAdmins);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, isDebouncing] = useDebouncedValue(
    searchInput.trim(),
    250
  );
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PlatformUserEntity | null>(
    null
  );
  const [detailAdmin, setDetailAdmin] = useState<PlatformUserEntity | null>(
    null
  );

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminRole, setAdminRole] = useState<AdminRole>(
    ADMIN_ROLES.OPERATIONS_ADMIN
  );

  const filtered = admins.filter((a) => {
    const role = a.adminRole ?? ADMIN_ROLES.SUPER_ADMIN;
    if (roleFilter !== "all" && role !== roleFilter) return false;
    if (!debouncedSearch) return true;
    const q = debouncedSearch.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      role.toLowerCase().includes(q)
    );
  });

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, adminRole }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: PlatformUserEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to create admin");
      }

      setAdmins((prev) => [json.data!, ...prev]);
      toast.success("Admin account created");
      setModalOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      setAdminRole(ADMIN_ROLES.OPERATIONS_ADMIN);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create admin");
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(id: string, nextRole: AdminRole) {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/v1/admin/admins/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adminRole: nextRole }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: PlatformUserEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update role");
      }
      setAdmins((prev) => prev.map((a) => (a.id === id ? json.data! : a)));
      if (detailAdmin?.id === id) setDetailAdmin(json.data);
      toast.success("Admin role updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Role update failed");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    try {
      const res = await fetch(`/api/v1/admin/admins/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to delete admin");
      }
      setAdmins((prev) => prev.filter((a) => a.id !== deleteTarget.id));
      toast.success("Admin account deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  function renderActionsMenu(admin: PlatformUserEntity) {
    const isSelf = admin.id === currentUserId;
    const isBusy = deletingId === admin.id;

    return (
      <Dropdown>
        <DropdownTrigger
          aria-label={`Actions for ${admin.name}`}
          isDisabled={isBusy}
          className="inline-flex size-8 items-center justify-center rounded-full text-foreground-icon-secondary hover:bg-background-tertiary-hover hover:text-foreground-icon-primary transition-colors disabled:opacity-40"
        >
          <RiMore2Fill className="size-4" />
        </DropdownTrigger>
        <DropdownPopover
          aria-label="Admin actions"
          placement="bottom end"
          variant="compact"
          className="w-48"
        >
          <DropdownItem
            onSelect={() => setDetailAdmin(admin)}
            className="flex items-center gap-2"
          >
            <RiEyeLine className="size-4 shrink-0" />
            <span>View details</span>
          </DropdownItem>
          {canDelete && !isSelf && (
            <>
              <DropdownDivider />
              <DropdownItem
                onSelect={() => setDeleteTarget(admin)}
                className="flex items-center gap-2 text-text-error-primary"
              >
                <RiDeleteBinLine className="size-4 shrink-0" />
                <span>Delete admin</span>
              </DropdownItem>
            </>
          )}
        </DropdownPopover>
      </Dropdown>
    );
  }

  const superAdminCount = admins.filter(
    (a) => (a.adminRole ?? ADMIN_ROLES.SUPER_ADMIN) === ADMIN_ROLES.SUPER_ADMIN
  ).length;
  const scopedAdminCount = admins.length - superAdminCount;

  const statsCards: Stat[] = [
    {
      icon: RiShieldUserFill,
      label: "Total Admins",
      value: admins.length.toLocaleString(),
      delta: "web_admin",
      deltaColor: "neutral",
      tone: "purple",
      caption: "Console administrator accounts",
    },
    {
      icon: RiShieldCheckFill,
      label: "Super Admins",
      value: superAdminCount.toLocaleString(),
      delta: "Full Access",
      deltaColor: "lime",
      tone: "blue",
      caption: "Unrestricted RBAC privileges",
    },
    {
      icon: RiUserSettingsFill,
      label: "Scoped Admins",
      value: scopedAdminCount.toLocaleString(),
      delta: "Role Scoped",
      deltaColor: "neutral",
      tone: "orange",
      caption: "Operations, Staff & Support",
    },
    {
      icon: RiKey2Fill,
      label: "RBAC Tiers",
      value: ROLE_OPTIONS.length.toString(),
      delta: "Enforced",
      deltaColor: "lime",
      tone: "purple",
      caption: "Distinct permission matrices",
    },
  ];

  return (
    <div className="w-full space-y-6 pb-12">
      {/* 1. Pinned Header */}
      <PageHeader
        title="Admins & RBAC"
        subtitle="Manage multiple administrator accounts and role-based access control for the admin panel."
      />

      {/* 2. Breadcrumbs */}
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Admins & RBAC" },
        ]}
      />

      {/* 3. Stats Cards */}
      <StatCards variant="footer" stats={statsCards} />

      {/* 4. Unified BoardUI Table/Grid Card */}
      <div className="w-full rounded-3xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 flex flex-col gap-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <p className="text-caption-1-regular text-text-tertiary">
              Total Results
            </p>
            <p className="text-body-medium font-semibold text-text-primary">
              {filtered.length}{" "}
              {filtered.length === 1 ? "administrator" : "administrators"}
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <SearchField
              aria-label="Search admins"
              placeholder="Search name, email, role..."
              value={searchInput}
              onChange={setSearchInput}
              isLoading={isDebouncing}
              className="w-full sm:w-64"
            />

            <Select
              aria-label="Filter by admin role"
              selectedKey={roleFilter}
              onSelectionChange={(k) => setRoleFilter(String(k) || "all")}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[165px] justify-between"
            >
              <SelectItem id="all">All Admin Roles</SelectItem>
              {ROLE_OPTIONS.map((r) => (
                <SelectItem key={r} id={r}>
                  {ADMIN_ROLE_LABELS[r]}
                </SelectItem>
              ))}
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

            {canWrite && (
              <Button
                variant="primary"
                size="medium"
                leadingIcon={RiAddLine}
                className="rounded-full h-9 px-4 shrink-0"
                onClick={() => setModalOpen(true)}
              >
                Add Admin
              </Button>
            )}
          </div>
        </div>

        {viewMode === "table" ? (
          <div className="rounded-2xl border border-separator-border overflow-hidden">
            <Table aria-label="Admin accounts table" size="md">
              <TableHeader>
                <TableColumn isRowHeader>Administrator</TableColumn>
                <TableColumn>Admin Role</TableColumn>
                <TableColumn>Permissions</TableColumn>
                <TableColumn>Created</TableColumn>
                <TableColumn>Actions</TableColumn>
              </TableHeader>
              <TableBody
                items={filtered}
                renderEmptyState={() => (
                  <div className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto gap-2">
                      <div className="size-12 rounded-2xl bg-background-tertiary-default flex items-center justify-center text-text-tertiary">
                        <RiShieldUserLine className="size-6" />
                      </div>
                      <span className="text-body-medium font-semibold text-text-primary">
                        No admin accounts found
                      </span>
                      <p className="text-body-2-regular text-text-secondary">
                        No administrators matched your active search or role
                        filter.
                      </p>
                    </div>
                  </div>
                )}
              >
                {(admin) => {
                  const role = admin.adminRole ?? ADMIN_ROLES.SUPER_ADMIN;
                  const isSelf = admin.id === currentUserId;
                  const permCount = ADMIN_ROLE_PERMISSIONS[role].length;
                  return (
                    <TableRow key={admin.id}>
                      <TableCell>
                        <div className="flex items-center gap-3.5">
                          <Avatar
                            size="lg"
                            src={admin.image || undefined}
                            initials={admin.name.slice(0, 2).toUpperCase()}
                            className="size-11 text-body-medium ring-1 ring-separator-border"
                          />
                          <div className="min-w-0">
                            <div className="text-body-medium font-medium text-text-primary flex items-center gap-2">
                              <span>{admin.name}</span>
                              {isSelf && (
                                <Chip color="purple" variant="subtle">
                                  You
                                </Chip>
                              )}
                            </div>
                            <div className="text-caption-1-regular text-text-tertiary">
                              {admin.email}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {canWrite && !isSelf ? (
                          <Select
                            aria-label={`Role for ${admin.name}`}
                            selectedKey={role}
                            isDisabled={updatingId === admin.id}
                            onSelectionChange={(k) =>
                              handleRoleChange(admin.id, String(k) as AdminRole)
                            }
                            size="sm"
                            triggerClassName="rounded-full px-3 min-w-[165px] justify-between"
                          >
                            {ROLE_OPTIONS.map((r) => (
                              <SelectItem key={r} id={r}>
                                {ADMIN_ROLE_LABELS[r]}
                              </SelectItem>
                            ))}
                          </Select>
                        ) : (
                          <Chip
                            color={
                              role === ADMIN_ROLES.SUPER_ADMIN
                                ? "purple"
                                : "blue"
                            }
                            variant="bold"
                          >
                            {ADMIN_ROLE_LABELS[role]}
                          </Chip>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip color="neutral" variant="subtle">
                          {permCount} permissions
                        </Chip>
                      </TableCell>
                      <TableCell className="text-caption-1-regular text-text-secondary">
                        {new Date(admin.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>{renderActionsMenu(admin)}</TableCell>
                    </TableRow>
                  );
                }}
              </TableBody>
            </Table>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-body-regular text-text-tertiary">
            No admin accounts found.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((admin) => {
              const role = admin.adminRole ?? ADMIN_ROLES.SUPER_ADMIN;
              const isSelf = admin.id === currentUserId;
              const permCount = ADMIN_ROLE_PERMISSIONS[role].length;
              return (
                <div
                  key={admin.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-separator-border bg-background-tertiary-default p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Avatar
                        size="lg"
                        src={admin.image || undefined}
                        initials={admin.name.slice(0, 2).toUpperCase()}
                        className="size-14 text-title-2-semibold ring-1 ring-separator-border"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-body-medium font-semibold text-text-primary">
                            {admin.name}
                          </p>
                          {isSelf && (
                            <Chip color="purple" variant="subtle">
                              You
                            </Chip>
                          )}
                        </div>
                        <p className="truncate text-caption-1-regular text-text-tertiary">
                          {admin.email}
                        </p>
                      </div>
                    </div>
                    {renderActionsMenu(admin)}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Chip
                      color={
                        role === ADMIN_ROLES.SUPER_ADMIN ? "purple" : "blue"
                      }
                      variant="bold"
                    >
                      {ADMIN_ROLE_LABELS[role]}
                    </Chip>
                    <Chip color="neutral" variant="subtle">
                      {permCount} permissions
                    </Chip>
                  </div>

                  <div className="flex items-center justify-between border-t border-separator-border pt-3 text-caption-1-regular text-text-secondary">
                    <span>Created</span>
                    <span>
                      {new Date(admin.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Role Permissions Matrix */}
      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-6 space-y-4">
        <div>
          <h2 className="text-title-2-semibold text-text-primary">
            Admin RBAC Role Matrix
          </h2>
          <p className="text-body-regular text-text-secondary">
            Role-based access control applies exclusively to the Admin Web
            Panel. Flutter apps enforce role-based authentication (user vs
            doctor).
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {ROLE_OPTIONS.map((r) => (
            <div
              key={r}
              className="rounded-2xl border border-separator-border bg-background-tertiary-default p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-body-medium font-semibold text-text-primary">
                  {ADMIN_ROLE_LABELS[r]}
                </span>
                <Chip color="purple" variant="subtle">
                  {ADMIN_ROLE_PERMISSIONS[r].length} perms
                </Chip>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ADMIN_ROLE_PERMISSIONS[r].map((perm) => (
                  <Chip key={perm} color="neutral" variant="caption">
                    {perm}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Admin Details Sheet */}
      <DetailSheet
        isOpen={detailAdmin !== null}
        onOpenChange={(open) => {
          if (!open) setDetailAdmin(null);
        }}
        title={detailAdmin?.name ?? "Administrator Details"}
        subtitle={detailAdmin?.email}
        footer={
          <Button
            type="button"
            variant="primary"
            size="small"
            onClick={() => setDetailAdmin(null)}
            className="rounded-full px-4"
          >
            Close
          </Button>
        }
      >
        {detailAdmin && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar
                size="lg"
                src={detailAdmin.image || undefined}
                initials={detailAdmin.name.slice(0, 2).toUpperCase()}
                className="size-16 text-title-2-semibold ring-1 ring-separator-border"
              />
              <div className="min-w-0 space-y-1.5">
                <Chip color="purple" variant="bold">
                  {
                    ADMIN_ROLE_LABELS[
                      detailAdmin.adminRole ?? ADMIN_ROLES.SUPER_ADMIN
                    ]
                  }
                </Chip>
                <p className="font-mono text-caption-1-regular text-text-tertiary break-all">
                  ID: {detailAdmin.id}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-body-medium font-semibold text-text-primary">
                Granted Permissions
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {ADMIN_ROLE_PERMISSIONS[
                  detailAdmin.adminRole ?? ADMIN_ROLES.SUPER_ADMIN
                ].map((perm) => (
                  <Chip key={perm} color="neutral" variant="caption">
                    {perm}
                  </Chip>
                ))}
              </div>
            </div>
          </div>
        )}
      </DetailSheet>

      {/* Delete Admin Confirmation Modal */}
      <Modal
        isOpen={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deletingId) setDeleteTarget(null);
        }}
        size="sm"
        isDismissable={!deletingId}
      >
        <ModalHeader
          title="Delete Administrator?"
          className="border-b border-separator-border pb-3"
        />
        <ModalBody className="py-4">
          <p className="text-body-regular text-text-secondary">
            Are you sure you want to permanently delete{" "}
            <span className="font-medium text-text-primary">
              {deleteTarget?.name}
            </span>
            ? Their console access and active sessions will be revoked
            immediately.
          </p>
        </ModalBody>
        <ModalFooter className="border-t border-separator-border pt-3">
          <Button
            type="button"
            variant="secondary"
            disabled={Boolean(deletingId)}
            onClick={() => setDeleteTarget(null)}
            className="rounded-full px-4"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={Boolean(deletingId)}
            onClick={handleConfirmDelete}
            className="rounded-full px-5"
          >
            {deletingId ? (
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

      {/* Create Admin Modal */}
      <Modal
        isOpen={modalOpen}
        onOpenChange={setModalOpen}
        size="md"
        isDismissable
      >
        <ModalHeader
          title="Create Admin Account"
          description="Assign an Admin RBAC role to scope panel permissions."
        />
        <form onSubmit={handleCreateAdmin}>
          <ModalBody className="space-y-4">
            <Input
              label="Full Name"
              leadingIcon={RiUserLine}
              value={name}
              onChange={setName}
              placeholder="Operations Manager"
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Email"
              type="email"
              leadingIcon={RiMailLine}
              value={email}
              onChange={setEmail}
              placeholder="ops@meditouch.com"
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Input
              label="Password"
              type="password"
              leadingIcon={RiLockLine}
              value={password}
              onChange={setPassword}
              placeholder="Minimum 8 characters"
              isRequired
              fieldClassName="rounded-full h-10 px-4"
            />
            <Select
              label="Admin Role"
              selectedKey={adminRole}
              onSelectionChange={(k) =>
                setAdminRole(
                  (String(k) as AdminRole) || ADMIN_ROLES.OPERATIONS_ADMIN
                )
              }
              className="w-full"
              triggerClassName="w-full rounded-full h-10 px-4 justify-between"
            >
              {ROLE_OPTIONS.map((r) => (
                <SelectItem key={r} id={r}>
                  {ADMIN_ROLE_LABELS[r]}
                </SelectItem>
              ))}
            </Select>
          </ModalBody>
          <ModalFooter>
            <Button
              type="button"
              variant="secondary"
              className="rounded-full px-4"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={saving}
              className="rounded-full px-5"
            >
              {saving ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size="sm" />
                  Creating...
                </span>
              ) : (
                "Create Admin"
              )}
            </Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
