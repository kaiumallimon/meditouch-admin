"use client";

import { useState } from "react";
import { CheckCircle2, MapPin, Search, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import type { EmergencyEntity } from "@/modules/emergencies/emergencies.types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-destructive" />
            Emergency Requests
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor incoming emergency requests, inspect locations, and mark
            resolved cases.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by user, service, status..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            All Requests ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Patient</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Requested</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No emergency requests found.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={item.userImage || undefined} />
                          <AvatarFallback>
                            {item.userName.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{item.userName}</div>
                          <div className="text-xs text-muted-foreground">
                            {item.userEmail}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{item.service}</TableCell>
                    <TableCell className="text-sm">
                      {item.userPhone || "N/A"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(item.requestTime).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.status === "done" ? "secondary" : "destructive"
                        }
                      >
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setMapTarget(item)}
                      >
                        <MapPin className="h-3.5 w-3.5 mr-1" />
                        Map
                      </Button>
                      {item.status === "pending" && (
                        <Button
                          size="sm"
                          disabled={updatingId === item.id}
                          onClick={() => handleMarkDone(item.id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                          Mark Done
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(mapTarget)}
        onOpenChange={(open) => !open && setMapTarget(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Emergency Location — {mapTarget?.userName}
            </DialogTitle>
            <DialogDescription>
              Coordinates: {mapTarget?.location.lat}, {mapTarget?.location.lng}
              {mapTarget?.location.address
                ? ` • ${mapTarget.location.address}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {mapTarget && (
            <div className="w-full h-[380px] rounded-md overflow-hidden border">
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
        </DialogContent>
      </Dialog>
    </div>
  );
}
