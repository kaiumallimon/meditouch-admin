"use client";

import { useState } from "react";
import { RiAddLine, RiDeleteBinLine, RiHeartPulseLine } from "@remixicon/react";
import type { EmergencyDoctorEntity } from "@/modules/emergency-doctors/emergency-doctors.types";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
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

export function EmergencyDoctorsClient({
  initialItems,
}: {
  initialItems: EmergencyDoctorEntity[];
}) {
  const [items, setItems] = useState(initialItems);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = items.filter((d) => {
    const q = search.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.email.toLowerCase().includes(q) ||
      d.specialization.toLowerCase().includes(q) ||
      d.hospital.toLowerCase().includes(q) ||
      d.district.toLowerCase().includes(q)
    );
  });

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/admin/emergency-doctors/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove emergency doctor");
      setItems((prev) => prev.filter((item) => item.id !== id));
      toast.success("Emergency doctor removed");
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
            <RiHeartPulseLine className="size-6 text-accent-500" />
            Emergency Doctors
          </h1>
          <p className="text-body-regular text-text-secondary">
            Manage on-call emergency doctors across partner hospitals.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <SearchField
            aria-label="Search emergency doctors"
            placeholder="Search emergency doctors..."
            value={search}
            onChange={setSearch}
            className="w-full sm:w-64"
          />
          <ButtonLink
            href="/emergency-doctors/new"
            variant="primary"
            size="medium"
            leadingIcon={RiAddLine}
            className="rounded-full px-4"
          >
            Add
          </ButtonLink>
        </div>
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="mb-3 px-2 text-title-2-semibold text-text-primary">
          Emergency Doctors ({filtered.length})
        </div>

        <Table aria-label="Emergency doctors table" size="sm">
          <TableHeader>
            <TableColumn isRowHeader>Doctor</TableColumn>
            <TableColumn>Specialization</TableColumn>
            <TableColumn>Hospital</TableColumn>
            <TableColumn>District</TableColumn>
            <TableColumn>Action</TableColumn>
          </TableHeader>
          <TableBody
            items={filtered}
            renderEmptyState={() => (
              <div className="py-8 text-center text-body-regular text-text-tertiary">
                No emergency doctors found.
              </div>
            )}
          >
            {(doc) => (
              <TableRow key={doc.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar
                      size="sm"
                      src={doc.image || undefined}
                      initials={doc.name.slice(0, 2).toUpperCase()}
                    />
                    <div>
                      <div className="text-body-medium text-text-primary">
                        {doc.name}
                      </div>
                      <div className="text-caption-1-regular text-text-tertiary">
                        {doc.email} • {doc.phone}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Chip color="purple" variant="subtle">
                    {doc.specialization}
                  </Chip>
                </TableCell>
                <TableCell>{doc.hospital}</TableCell>
                <TableCell>{doc.district}</TableCell>
                <TableCell>
                  <IconButton
                    icon={RiDeleteBinLine}
                    size="small"
                    aria-label="Remove emergency doctor"
                    disabled={deletingId === doc.id}
                    onClick={() => handleDelete(doc.id)}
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
