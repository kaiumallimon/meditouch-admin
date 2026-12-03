"use client";

import { useState } from "react";
import { RiAddLine, RiDeleteBinLine, RiNurseLine } from "@remixicon/react";
import type { NurseEntity } from "@/modules/nurses/nurses.types";
import { Avatar } from "@/components/base/avatar/avatar";
import { ButtonLink } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { SearchField } from "@/components/base/search-field/search-field";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { toast } from "@/components/base/toast/toast";

export function NursesClient({ initialItems }: { initialItems: NurseEntity[] }) {
  const [items, setItems] = useState(initialItems);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = items.filter((n) => {
    const q = search.toLowerCase();
    return (
      n.name.toLowerCase().includes(q) ||
      n.email.toLowerCase().includes(q) ||
      n.district.toLowerCase().includes(q)
    );
  });

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/admin/nurses/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove nurse");
      setItems((prev) => prev.filter((item) => item.id !== id));
      toast.success("Nurse removed");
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
            <RiNurseLine className="size-6 text-accent-500" />
            Nurses
          </h1>
          <p className="text-body-regular text-text-secondary">
            Manage registered nurses available for home care.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <SearchField
            aria-label="Search nurses"
            placeholder="Search nurses..."
            value={search}
            onChange={setSearch}
            className="w-full sm:w-64"
          />
          <ButtonLink
            href="/nurses/new"
            variant="primary"
            size="medium"
            leadingIcon={RiAddLine}
            className="rounded-full px-4"
          >
            Add Nurse
          </ButtonLink>
        </div>
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="mb-3 px-2 text-title-2-semibold text-text-primary">
          Nurses ({filtered.length})
        </div>

        <Table aria-label="Nurses table" size="sm">
          <TableHeader>
            <TableColumn isRowHeader>Nurse</TableColumn>
            <TableColumn>District</TableColumn>
            <TableColumn>Gender</TableColumn>
            <TableColumn>Charge</TableColumn>
            <TableColumn>Action</TableColumn>
          </TableHeader>
          <TableBody
            items={filtered}
            renderEmptyState={() => (
              <div className="py-8 text-center text-body-regular text-text-tertiary">
                No nurses found.
              </div>
            )}
          >
            {(nurse) => (
              <TableRow key={nurse.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar
                      size="sm"
                      src={nurse.image || undefined}
                      initials={nurse.name.slice(0, 2).toUpperCase()}
                    />
                    <div>
                      <div className="text-body-medium text-text-primary">
                        {nurse.name}
                      </div>
                      <div className="text-caption-1-regular text-text-tertiary">
                        {nurse.email} • {nurse.phone}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{nurse.district}</TableCell>
                <TableCell>{nurse.gender}</TableCell>
                <TableCell className="font-semibold">৳{nurse.charge}</TableCell>
                <TableCell>
                  <IconButton
                    icon={RiDeleteBinLine}
                    size="small"
                    aria-label="Remove nurse"
                    disabled={deletingId === nurse.id}
                    onClick={() => handleDelete(nurse.id)}
                  />
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
