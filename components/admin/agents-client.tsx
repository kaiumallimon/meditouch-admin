"use client";

import { useState } from "react";
import { RiAddLine, RiDeleteBinLine, RiUserFollowLine } from "@remixicon/react";
import type { AgentEntity } from "@/modules/agents/agents.types";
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

export function AgentsClient({ initialItems }: { initialItems: AgentEntity[] }) {
  const [items, setItems] = useState(initialItems);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = items.filter((a) => {
    const q = search.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.email.toLowerCase().includes(q) ||
      a.address.toLowerCase().includes(q)
    );
  });

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/admin/agents/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove agent");
      setItems((prev) => prev.filter((item) => item.id !== id));
      toast.success("Agent removed");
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
            <RiUserFollowLine className="size-6 text-accent-500" />
            Agents
          </h1>
          <p className="text-body-regular text-text-secondary">
            Manage field agents assisting patients with appointments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <SearchField
            aria-label="Search agents"
            placeholder="Search agents..."
            value={search}
            onChange={setSearch}
            className="w-full sm:w-64"
          />
          <ButtonLink
            href="/agents/new"
            variant="primary"
            size="medium"
            leadingIcon={RiAddLine}
            className="rounded-full px-4"
          >
            Add Agent
          </ButtonLink>
        </div>
      </div>

      <div className="rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="mb-3 px-2 text-title-2-semibold text-text-primary">
          Agents ({filtered.length})
        </div>

        <Table aria-label="Agents table" size="sm">
          <TableHeader>
            <TableColumn isRowHeader>Agent</TableColumn>
            <TableColumn>Address / District</TableColumn>
            <TableColumn>Gender</TableColumn>
            <TableColumn>Action</TableColumn>
          </TableHeader>
          <TableBody
            items={filtered}
            renderEmptyState={() => (
              <div className="py-8 text-center text-body-regular text-text-tertiary">
                No agents found.
              </div>
            )}
          >
            {(agent) => (
              <TableRow key={agent.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar
                      size="sm"
                      src={agent.image || undefined}
                      initials={agent.name.slice(0, 2).toUpperCase()}
                    />
                    <div>
                      <div className="text-body-medium text-text-primary">
                        {agent.name}
                      </div>
                      <div className="text-caption-1-regular text-text-tertiary">
                        {agent.email} • {agent.phone}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{agent.address}</TableCell>
                <TableCell>{agent.gender}</TableCell>
                <TableCell>
                  <IconButton
                    icon={RiDeleteBinLine}
                    size="small"
                    aria-label="Remove agent"
                    disabled={deletingId === agent.id}
                    onClick={() => handleDelete(agent.id)}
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
