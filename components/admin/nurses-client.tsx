"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import type { NurseEntity } from "@/modules/nurses/nurses.types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            Nurses
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage registered nurses available for home care.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search nurses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button render={<Link href="/nurses/new" />}>
            <Plus className="h-4 w-4 mr-1" />
            Add Nurse
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nurses ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nurse</TableHead>
                <TableHead>District</TableHead>
                <TableHead>Gender</TableHead>
                <TableHead>Charge</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No nurses found.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((nurse) => (
                  <TableRow key={nurse.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={nurse.image || undefined} />
                          <AvatarFallback>
                            {nurse.name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{nurse.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {nurse.email} • {nurse.phone}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{nurse.district}</TableCell>
                    <TableCell>{nurse.gender}</TableCell>
                    <TableCell className="font-semibold">
                      ৳{nurse.charge}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={deletingId === nurse.id}
                        onClick={() => handleDelete(nurse.id)}
                        className="text-destructive hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
