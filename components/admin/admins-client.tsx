"use client";

import { useState } from "react";
import {
  RiAddLine,
  RiDeleteBinLine,
  RiLockLine,
  RiMailLine,
  RiShieldUserLine,
  RiUserLine,
} from "@remixicon/react";
import {
  ADMIN_ROLE_LABELS,
  ADMIN_ROLE_PERMISSIONS,
} from "@/core/rbac/permissions";
import { ADMIN_ROLES, type AdminRole } from "@/core/rbac/roles";
import type { PlatformUserEntity } from "@/modules/users/users.types";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Input } from "@/components/base/input/input";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { Spinner } from "@/components/base/spinner/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { toast } from "@/components/base/toast/toast";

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
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminRole, setAdminRole] = useState<AdminRole>(
    ADMIN_ROLES.OPERATIONS_ADMIN
  );

  const filtered = admins.filter((a) => {
    const q = search.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      (a.adminRole ?? "").toLowerCase().includes(q)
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
      toast.success("Admin role updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Role update failed");
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/admin/admins/${id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to delete admin");
      }
      setAdmins((prev) => prev.filter((a) => a.id !== id));
      toast.success("Admin account deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-title-1-semibold text-text-primary flex items-center gap-2">
            <RiShieldUserLine className="size-6 text-accent-500" />
            Admins &amp; RBAC
          </h1>
          <p className="text-body-regular text-text-secondary">
            Manage multiple administrator accounts and role-based access
            control for the admin panel.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <SearchField
            aria-label="Search admins"
            placeholder="Search admins..."
            value={search}
            onChange={setSearch}
            className="w-full sm:w-64"
          />
          {canWrite && (
            <Button
              variant="primary"
              size="medium"
              leadingIcon={RiAddLine}
              className="rounded-full px-4"
              onClick={() => setModalOpen(true)}
            >
              Add Admin
            </Button>
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="mb-3 px-2 text-title-2-semibold text-text-primary">
          Admin Accounts ({filtered.length})
        </div>

        <Table aria-label="Admin accounts table" size="sm">
          <TableHeader>
            <TableColumn isRowHeader>Administrator</TableColumn>
            <TableColumn>Admin Role</TableColumn>
            <TableColumn>Permissions</TableColumn>
            <TableColumn>Created</TableColumn>
            {canDelete && <TableColumn>Action</TableColumn>}
          </TableHeader>
          <TableBody
            items={filtered}
            renderEmptyState={() => (
              <div className="py-8 text-center text-body-regular text-text-tertiary">
                No admin accounts found.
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
                    <div className="flex items-center gap-3">
                      <Avatar
                        size="sm"
                        src={admin.image || undefined}
                        initials={admin.name.slice(0, 2).toUpperCase()}
                      />
                      <div>
                        <div className="text-body-medium text-text-primary flex items-center gap-2">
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
                          role === ADMIN_ROLES.SUPER_ADMIN ? "purple" : "blue"
                        }
                        variant="subtle"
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
                  <TableCell className="text-caption-1-regular text-text-tertiary">
                    {new Date(admin.createdAt).toLocaleDateString()}
                  </TableCell>
                  {canDelete && (
                    <TableCell>
                      <IconButton
                        icon={RiDeleteBinLine}
                        size="small"
                        aria-label="Delete admin"
                        disabled={isSelf || deletingId === admin.id}
                        onClick={() => handleDelete(admin.id)}
                      />
                    </TableCell>
                  )}
                </TableRow>
              );
            }}
          </TableBody>
        </Table>
      </div>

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
