"use client";

import { useState } from "react";
import {
  RiAlarmWarningLine,
  RiCheckboxCircleLine,
  RiMapPinLine,
} from "@remixicon/react";
import type { EmergencyEntity } from "@/modules/emergencies/emergencies.types";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
  Modal,
  ModalBody,
  ModalHeader,
} from "@/components/base/modal/modal";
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

export function EmergenciesClient({
  initialItems,
}: {
  initialItems: EmergencyEntity[];
}) {
  const [items, setItems] = useState(initialItems);
  const [search, setSearch] = useState("");
  const [mapTarget, setMapTarget] = useState<EmergencyEntity | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filtered = items.filter((item) => {
    const q = search.toLowerCase();
    return (
      item.userName.toLowerCase().includes(q) ||
      item.userEmail.toLowerCase().includes(q) ||
      item.service.toLowerCase().includes(q) ||
      item.status.toLowerCase().includes(q)
    );
  });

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
      toast.success("Emergency request marked as done");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-title-1-semibold text-text-primary flex items-center gap-2">
            <RiAlarmWarningLine className="size-6 text-text-error-primary" />
            Emergency Requests
          </h1>
          <p className="text-body-regular text-text-secondary">
            Monitor incoming emergency requests, inspect locations, and mark
            resolved cases.
          </p>
        </div>

        <SearchField
          aria-label="Search emergencies"
          placeholder="Search by user, service, status..."
          value={search}
          onChange={setSearch}
          className="w-full sm:w-72"
        />
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="mb-3 px-2 text-title-2-semibold text-text-primary">
          All Requests ({filtered.length})
        </div>

        <Table aria-label="Emergency requests table" size="sm">
          <TableHeader>
            <TableColumn isRowHeader>Patient</TableColumn>
            <TableColumn>Service</TableColumn>
            <TableColumn>Contact</TableColumn>
            <TableColumn>Requested</TableColumn>
            <TableColumn>Status</TableColumn>
            <TableColumn>Actions</TableColumn>
          </TableHeader>
          <TableBody
            items={filtered}
            renderEmptyState={() => (
              <div className="py-8 text-center text-body-regular text-text-tertiary">
                No emergency requests found.
              </div>
            )}
          >
            {(item) => (
              <TableRow key={item.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar
                      size="sm"
                      src={item.userImage || undefined}
                      initials={item.userName.slice(0, 2).toUpperCase()}
                    />
                    <div>
                      <div className="text-body-medium text-text-primary">
                        {item.userName}
                      </div>
                      <div className="text-caption-1-regular text-text-tertiary">
                        {item.userEmail}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{item.service}</TableCell>
                <TableCell>{item.userPhone || "N/A"}</TableCell>
                <TableCell>
                  {new Date(item.requestTime).toLocaleString()}
                </TableCell>
                <TableCell>
                  <Chip
                    color={item.status === "done" ? "lime" : "rose"}
                    variant="subtle"
                  >
                    {item.status}
                  </Chip>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="small"
                      leadingIcon={RiMapPinLine}
                      className="rounded-full"
                      onClick={() => setMapTarget(item)}
                    >
                      Map
                    </Button>
                    {item.status === "pending" && (
                      <Button
                        variant="primary"
                        size="small"
                        leadingIcon={RiCheckboxCircleLine}
                        disabled={updatingId === item.id}
                        className="rounded-full"
                        onClick={() => handleMarkDone(item.id)}
                      >
                        Mark Done
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Modal
        isOpen={Boolean(mapTarget)}
        onOpenChange={(open) => !open && setMapTarget(null)}
        size="lg"
        isDismissable
      >
        <ModalHeader
          title={`Emergency Location — ${mapTarget?.userName ?? ""}`}
          description={`Coordinates: ${mapTarget?.location.lat}, ${mapTarget?.location.lng}${
            mapTarget?.location.address ? ` • ${mapTarget.location.address}` : ""
          }`}
        />
        <ModalBody>
          {mapTarget && (
            <div className="w-full h-[380px] rounded-2xl overflow-hidden border border-separator-border">
              <iframe
                title="Emergency Location Map"
                className="w-full h-full border-0"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                  mapTarget.location.lng - 0.01
                },${mapTarget.location.lat - 0.01},${
                  mapTarget.location.lng + 0.01
                },${mapTarget.location.lat + 0.01}&layer=mapnik&marker=${
                  mapTarget.location.lat
                },${mapTarget.location.lng}`}
              />
            </div>
          )}
        </ModalBody>
      </Modal>
    </div>
  );
}
