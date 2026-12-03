"use client";

import { useState } from "react";
import { RiDeleteBinLine, RiGroupLine } from "@remixicon/react";
import { ADMIN_ROLE_LABELS } from "@/core/rbac/permissions";
import { ROLES, type AppRole } from "@/core/rbac/roles";
import type { PlatformUserEntity } from "@/modules/users/users.types";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { IconButton } from "@/components/base/buttons/icon-button";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { toast } from "@/components/base/toast/toast";

interface UsersClientProps {
  initialUsers: PlatformUserEntity[];
  currentUserId: string;
  canDelete: boolean;
}

const ROLE_CHIP_COLORS: Record<AppRole, "purple" | "blue" | "lime"> = {
  admin: "purple",
  doctor: "blue",
  user: "lime",
};

export function UsersClient({
  initialUsers,
  currentUserId,
  canDelete,
}: UsersClientProps) {
  const [users, setUsers] = useState(initialUsers);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = users.filter((u) => {
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const q = search.toLowerCase();
    const matchesQuery =
      u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/admin/users/${id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        success: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to delete user");
      }
      setUsers((prev) => prev.filter((u) => u.id !== id));
      toast.success("Account deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-title-1-semibold text-text-primary flex items-center gap-2">
            <RiGroupLine className="size-6 text-accent-500" />
            Platform Users
          </h1>
          <p className="text-body-regular text-text-secondary">
            View all registered accounts across Admin Web, Flutter Patient, and
            Flutter Doctor panels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by role"
            selectedKey={roleFilter}
            onSelectionChange={(k) => setRoleFilter(String(k) || "all")}
            size="sm"
            triggerClassName="rounded-full px-3.5 min-w-[150px] justify-between"
          >
            <SelectItem id="all">All Roles</SelectItem>
            <SelectItem id={ROLES.USER}>Patients (user)</SelectItem>
            <SelectItem id={ROLES.DOCTOR}>Doctors (doctor)</SelectItem>
            <SelectItem id={ROLES.ADMIN}>Admins (admin)</SelectItem>
          </Select>

          <SearchField
            aria-label="Search users"
            placeholder="Search by name or email..."
            value={search}
            onChange={setSearch}
            className="w-full sm:w-64"
          />
        </div>
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="mb-3 px-2 text-title-2-semibold text-text-primary">
          Accounts ({filtered.length})
        </div>

        <Table aria-label="Platform users table" size="sm">
          <TableHeader>
            <TableColumn isRowHeader>Account</TableColumn>
            <TableColumn>Panel Role</TableColumn>
            <TableColumn>Admin RBAC</TableColumn>
            <TableColumn>Phone</TableColumn>
            <TableColumn>Joined</TableColumn>
            {canDelete && <TableColumn>Action</TableColumn>}
          </TableHeader>
          <TableBody
            items={filtered}
            renderEmptyState={() => (
              <div className="py-8 text-center text-body-regular text-text-tertiary">
                No accounts found.
              </div>
            )}
          >
            {(u) => {
              const isSelf = u.id === currentUserId;
              return (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar
                        size="sm"
                        src={u.image || undefined}
                        initials={u.name.slice(0, 2).toUpperCase()}
                      />
                      <div>
                        <div className="text-body-medium text-text-primary">
                          {u.name}
                        </div>
                        <div className="text-caption-1-regular text-text-tertiary">
                          {u.email}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Chip color={ROLE_CHIP_COLORS[u.role]} variant="subtle">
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
                  <TableCell>{u.phone || "—"}</TableCell>
                  <TableCell className="text-caption-1-regular text-text-tertiary">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </TableCell>
                  {canDelete && (
                    <TableCell>
                      <IconButton
                        icon={RiDeleteBinLine}
                        size="small"
                        aria-label="Delete user"
                        disabled={isSelf || deletingId === u.id}
                        onClick={() => handleDelete(u.id)}
                      />
                    </TableCell>
                  )}
                </TableRow>
              );
            }}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
