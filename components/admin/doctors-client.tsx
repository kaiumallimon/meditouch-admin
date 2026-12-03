"use client";

import { useState } from "react";
import { RiAddLine, RiDeleteBinLine, RiStethoscopeLine } from "@remixicon/react";
import type { DoctorEntity } from "@/modules/doctors/doctors.types";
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

export function DoctorsClient({
  initialDoctors,
}: {
  initialDoctors: DoctorEntity[];
}) {
  const [doctors, setDoctors] = useState(initialDoctors);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = doctors.filter((doc) => {
    const q = search.toLowerCase();
    return (
      doc.name.toLowerCase().includes(q) ||
      doc.email.toLowerCase().includes(q) ||
      doc.specialization.toLowerCase().includes(q) ||
      doc.district.toLowerCase().includes(q)
    );
  });

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/admin/doctors/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove doctor");
      setDoctors((prev) => prev.filter((d) => d.id !== id));
      toast.success("Doctor removed");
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
            <RiStethoscopeLine className="size-6 text-accent-500" />
            Doctors
          </h1>
          <p className="text-body-regular text-text-secondary">
            Manage registered doctors and their specializations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <SearchField
            aria-label="Search doctors"
            placeholder="Search doctors..."
            value={search}
            onChange={setSearch}
            className="w-full sm:w-64"
          />
          <ButtonLink
            href="/doctors/new"
            variant="primary"
            size="medium"
            leadingIcon={RiAddLine}
            className="rounded-full px-4"
          >
            Register
          </ButtonLink>
        </div>
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="mb-3 px-2 text-title-2-semibold text-text-primary">
          Registered Doctors ({filtered.length})
        </div>

        <Table aria-label="Doctors table" size="sm">
          <TableHeader>
            <TableColumn isRowHeader>Doctor</TableColumn>
            <TableColumn>Specialization</TableColumn>
            <TableColumn>License ID</TableColumn>
            <TableColumn>District</TableColumn>
            <TableColumn>Fee</TableColumn>
            <TableColumn>Action</TableColumn>
          </TableHeader>
          <TableBody
            items={filtered}
            renderEmptyState={() => (
              <div className="py-8 text-center text-body-regular text-text-tertiary">
                No doctors found.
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
                <TableCell className="font-mono text-caption-1-regular">
                  {doc.licenseId}
                </TableCell>
                <TableCell>{doc.district}</TableCell>
                <TableCell className="font-semibold">
                  ৳{doc.visitingFee}
                </TableCell>
                <TableCell>
                  <IconButton
                    icon={RiDeleteBinLine}
                    size="small"
                    aria-label="Remove doctor"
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
