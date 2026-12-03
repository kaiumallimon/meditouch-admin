"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  RiAddLine,
  RiCheckboxCircleLine,
  RiCloseLine,
  RiCoinsFill,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeLine,
  RiFileCopyLine,
  RiForbidLine,
  RiHistoryLine,
  RiKey2Line,
  RiLayoutGridLine,
  RiMapPin2Line,
  RiMore2Fill,
  RiNurseFill,
  RiNurseLine,
  RiTableLine,
} from "@remixicon/react";
import type {
  NurseDegree,
  NurseEntity,
  NurseSortOption,
  PaginatedNursesResult,
} from "@/modules/nurses/nurses.types";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import {
  Dropdown,
  DropdownDivider,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from "@/components/base/dropdown/dropdown";
import { Input } from "@/components/base/input/input";
import { Label } from "@/components/base/input/label";
import {
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
} from "@/components/base/modal/modal";
import { Pagination } from "@/components/base/pagination/pagination";
import { SearchField } from "@/components/base/search-field/search-field";
import { Select, SelectItem } from "@/components/base/select/select";
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
import { Skeleton } from "@/components/base/skeleton/skeleton";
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

interface NursesClientProps {
  initialData: PaginatedNursesResult;
  canWrite: boolean;
  canDelete: boolean;
  openRegisterOnMount?: boolean;
}

const EMPTY_DEGREE: NurseDegree = { degree: "", year: "", institution: "" };

export function NursesClient({
  initialData,
  canWrite,
  canDelete,
  openRegisterOnMount = false,
}: NursesClientProps) {
  const router = useRouter();
  const [data, setData] = useState<PaginatedNursesResult>(initialData);
  const [loading, setLoading] = useState(false);

  // Filters, Pagination & View Mode
  const [page, setPage] = useState(initialData.page);
  const [limit, setLimit] = useState(initialData.limit);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [districtFilter, setDistrictFilter] = useState<string>("all");
  const [sort, setSort] = useState<NurseSortOption>("newest");
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Details & Modals
  const [viewNurse, setViewNurse] = useState<NurseEntity | null>(null);
  const [editNurse, setEditNurse] = useState<NurseEntity | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editDistrict, setEditDistrict] = useState("");
  const [editCharge, setEditCharge] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NurseEntity | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(openRegisterOnMount);

  // Registration Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [charge, setCharge] = useState("800");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Female");
  const [dob, setDob] = useState("");
  const [image, setImage] = useState("");
  const [degrees, setDegrees] = useState<NurseDegree[]>([{ ...EMPTY_DEGREE }]);
  const [submitting, setSubmitting] = useState(false);

  const isFirstRender = useRef(true);
  const isDebouncing = searchInput !== debouncedSearch;

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchNurses = useCallback(
    async (
      targetPage: number,
      targetLimit: number,
      targetSearch: string,
      targetDistrict: string,
      targetSort: NurseSortOption
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(targetLimit),
          sort: targetSort,
        });
        if (targetSearch.trim()) params.set("q", targetSearch.trim());
        if (targetDistrict && targetDistrict !== "all") {
          params.set("district", targetDistrict);
        }

        const res = await fetch(`/api/v1/admin/nurses?${params.toString()}`);
        const json = (await res.json()) as {
          success: boolean;
          data?: PaginatedNursesResult;
          error?: { message: string };
        };
        if (res.ok && json.success && json.data) {
          setData(json.data);
        } else {
          toast.error(json.error?.message || "Failed to load nurses");
        }
      } catch {
        toast.error("Failed to fetch nurses");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchNurses(page, limit, debouncedSearch, districtFilter, sort);
  }, [page, limit, debouncedSearch, districtFilter, sort, fetchNurses]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [data.items]);

  const visibleIds = data.items.map((d) => d.id);

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleLimitChange(nextLimit: number) {
    setLimit(nextLimit);
    setPage(1);
  }

  async function handleCopyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied to clipboard`);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  }

  function openEditModal(nurse: NurseEntity) {
    setEditNurse(nurse);
    setEditName(nurse.name);
    setEditEmail(nurse.email);
    setEditPhone(nurse.phone);
    setEditDistrict(nurse.district);
    setEditCharge(String(nurse.charge));
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editNurse) return;
    setEditSaving(true);
    try {
      const res = await fetch(`/api/v1/admin/nurses/${editNurse.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          email: editEmail.trim(),
          phone: editPhone.trim(),
          district: editDistrict.trim(),
          charge: Number(editCharge),
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: NurseEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update nurse");
      }
      toast.success("Nurse updated successfully");
      setData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === editNurse.id ? json.data! : item
        ),
      }));
      if (viewNurse?.id === editNurse.id) {
        setViewNurse(json.data);
      }
      setEditNurse(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setEditSaving(false);
    }
  }

  async function handleToggleStatus(nurse: NurseEntity) {
    const nextStatus = nurse.status === "suspended" ? "active" : "suspended";
    try {
      const res = await fetch(`/api/v1/admin/nurses/${nurse.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: NurseEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update status");
      }
      toast.success(
        nextStatus === "suspended"
          ? `${nurse.name} suspended`
          : `${nurse.name} activated`
      );
      setData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === nurse.id ? json.data! : item
        ),
      }));
      if (viewNurse?.id === nurse.id) {
        setViewNurse(json.data);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update status"
      );
    }
  }

  async function handleSendPasswordReset(nurse: NurseEntity) {
    try {
      const res = await fetch(
        `/api/v1/admin/nurses/${nurse.id}/password-reset`,
        { method: "POST" }
      );
      const json = (await res.json()) as {
        success: boolean;
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(
          json.error?.message || "Failed to send password reset email"
        );
      }
      toast.success(`Password reset email sent to ${nurse.email}`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to send password reset"
      );
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/v1/admin/nurses/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error?.message || "Failed to remove nurse");
      }
      toast.success("Nurse account removed");
      setDeleteTarget(null);
      if (viewNurse?.id === deleteTarget.id) setViewNurse(null);
      await fetchNurses(page, limit, debouncedSearch, districtFilter, sort);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  }

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    try {
      await Promise.all(
        ids.map((id) => fetch(`/api/v1/admin/nurses/${id}`, { method: "DELETE" }))
      );
      toast.success(
        `Removed ${ids.length} nurse${ids.length === 1 ? "" : "s"}`
      );
      setSelectedIds(new Set());
      await fetchNurses(page, limit, debouncedSearch, districtFilter, sort);
    } catch {
      toast.error("Failed to remove selected nurses");
    }
  }

  function resetRegisterForm() {
    setName("");
    setEmail("");
    setPhone("");
    setDistrict("");
    setCharge("800");
    setGender("Female");
    setDob("");
    setImage("");
    setDegrees([{ ...EMPTY_DEGREE }]);
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/admin/nurses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          district,
          charge: Number(charge),
          gender,
          dob,
          image,
          degrees,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { nurse: NurseEntity; emailSent: boolean; emailNote?: string };
        error?: { message: string };
      };

      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to register nurse");
      }

      if (json.data?.emailSent) {
        toast.success("Nurse registered & credentials emailed!");
      } else {
        toast.success("Nurse registered successfully.");
        toast.warning(
          json.data?.emailNote
            ? `Credentials email failed: ${json.data.emailNote}`
            : "Credentials email could not be sent."
        );
      }

      setRegisterOpen(false);
      resetRegisterForm();
      setPage(1);
      void fetchNurses(1, limit, debouncedSearch, districtFilter, sort);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to register");
    } finally {
      setSubmitting(false);
    }
  }

  function renderActionsMenu(nurse: NurseEntity) {
    const isSuspended = nurse.status === "suspended";
    return (
      <Dropdown>
        <DropdownTrigger
          aria-label={`Actions for ${nurse.name}`}
          className="inline-flex size-8 items-center justify-center rounded-full text-foreground-icon-secondary hover:bg-background-tertiary-hover hover:text-foreground-icon-primary transition-colors disabled:opacity-50"
        >
          <RiMore2Fill className="size-4" />
        </DropdownTrigger>
        <DropdownPopover
          aria-label="Nurse actions"
          placement="bottom end"
          variant="compact"
          className="w-56"
        >
          <DropdownItem
            onSelect={() => setViewNurse(nurse)}
            className="flex items-center gap-2"
          >
            <RiEyeLine className="size-4 shrink-0" />
            <span>View Details</span>
          </DropdownItem>
          {canWrite && (
            <DropdownItem
              onSelect={() => openEditModal(nurse)}
              className="flex items-center gap-2"
            >
              <RiEditLine className="size-4 shrink-0" />
              <span>Edit Nurse</span>
            </DropdownItem>
          )}
          <DropdownDivider />
          <DropdownItem
            onSelect={() => void handleCopyText(nurse.email, "Email")}
            className="flex items-center gap-2"
          >
            <RiFileCopyLine className="size-4 shrink-0" />
            <span>Copy Email</span>
          </DropdownItem>
          <DropdownItem
            onSelect={() => void handleCopyText(nurse.phone, "Phone")}
            className="flex items-center gap-2"
          >
            <RiFileCopyLine className="size-4 shrink-0" />
            <span>Copy Phone</span>
          </DropdownItem>
          <DropdownDivider />
          <DropdownItem
            onSelect={() =>
              router.push(`/audit?search=${encodeURIComponent(nurse.email)}`)
            }
            className="flex items-center gap-2"
          >
            <RiHistoryLine className="size-4 shrink-0" />
            <span>View Activity</span>
          </DropdownItem>
          {canWrite && (
            <DropdownItem
              onSelect={() => void handleSendPasswordReset(nurse)}
              className="flex items-center gap-2"
            >
              <RiKey2Line className="size-4 shrink-0" />
              <span>Send Password Reset</span>
            </DropdownItem>
          )}
          {(canWrite || canDelete) && <DropdownDivider />}
          {canWrite && (
            <DropdownItem
              onSelect={() => void handleToggleStatus(nurse)}
              className="flex items-center gap-2"
            >
              {isSuspended ? (
                <>
                  <RiCheckboxCircleLine className="size-4 text-status-lime-text shrink-0" />
                  <span>Activate Account</span>
                </>
              ) : (
                <>
                  <RiForbidLine className="size-4 text-status-orange-text shrink-0" />
                  <span>Suspend Account</span>
                </>
              )}
            </DropdownItem>
          )}
          {canDelete && (
            <DropdownItem
              onSelect={() => setDeleteTarget(nurse)}
              className="flex items-center gap-2 text-text-error-primary"
            >
              <RiDeleteBinLine className="size-4 shrink-0" />
              <span>Delete Account</span>
            </DropdownItem>
          )}
        </DropdownPopover>
      </Dropdown>
    );
  }

  const statsCards: Stat[] = [
    {
      icon: RiNurseFill,
      label: "Total Nurses",
      value: data.stats.totalNurses.toString(),
      delta: "Directory",
      deltaColor: "lime",
      tone: "purple",
      caption: "Registered nursing staff",
    },
    {
      icon: RiCheckboxCircleLine,
      label: "Active Nurses",
      value: data.stats.activeNurses.toString(),
      delta: "Verified",
      deltaColor: "lime",
      tone: "emerald",
      caption: "Available for care assignments",
    },
    {
      icon: RiCoinsFill,
      label: "Avg. Service Charge",
      value: `৳${data.stats.avgCharge.toLocaleString()}`,
      delta: "Home Care",
      deltaColor: "lime",
      tone: "orange",
      caption: "Mean nurse visit charge",
    },
    {
      icon: RiMapPin2Line,
      label: "Districts Covered",
      value: data.stats.districtsCount.toString(),
      delta: "Locations",
      deltaColor: "neutral",
      tone: "blue",
      caption: "Active service districts",
    },
  ];

  const startIndex = data.total === 0 ? 0 : (data.page - 1) * data.limit + 1;
  const endIndex = Math.min(data.page * data.limit, data.total);

  return (
    <div className="w-full space-y-6 pb-12">
      {/* 1. Header */}
      <PageHeader
        title="Nurses"
        subtitle="Manage registered nursing staff, filter by service district, and onboard new nurses."
      />

      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Nurses" }]} />

      {/* 2. Stats Cards */}
      <StatCards variant="footer" stats={statsCards} />

      {/* 3. Unified BoardUI Table/Grid Card with Search, Filter, Sort, Switch & Pagination */}
      <div className="w-full rounded-3xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 flex flex-col gap-4 shadow-xs">
        {/* Card Top Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <p className="text-caption-1-regular text-text-tertiary">
              Total Results
            </p>
            <p className="text-body-medium font-semibold text-text-primary">
              {data.total} {data.total === 1 ? "nurse" : "nurses"}
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <Select
              aria-label="Filter by district"
              selectedKey={districtFilter}
              onSelectionChange={(k) => {
                setDistrictFilter(String(k) || "all");
                setPage(1);
              }}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[165px] justify-between"
            >
              <SelectItem id="all">All Districts</SelectItem>
              {data.stats.districts.map((dist) => (
                <SelectItem key={dist} id={dist}>
                  {dist}
                </SelectItem>
              ))}
            </Select>

            <Select
              aria-label="Sort nurses"
              selectedKey={sort}
              onSelectionChange={(k) => {
                setSort((String(k) as NurseSortOption) || "newest");
                setPage(1);
              }}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[165px] justify-between"
            >
              <SelectItem id="newest">Newest First</SelectItem>
              <SelectItem id="name_asc">Name (A–Z)</SelectItem>
              <SelectItem id="charge_asc">Charge: Low to High</SelectItem>
              <SelectItem id="charge_desc">Charge: High to Low</SelectItem>
            </Select>

            <SearchField
              aria-label="Search nurses"
              placeholder="Search"
              value={searchInput}
              onChange={setSearchInput}
              size="medium"
              isLoading={isDebouncing || loading}
              className="w-full sm:w-56"
            />

            <PillTabList
              aria-label="View mode"
              className="rounded-full border border-separator-border bg-background-tertiary-default p-1"
            >
              <PillTab
                variant="blue"
                icon={RiTableLine}
                isSelected={viewMode === "table"}
                onSelect={() => setViewMode("table")}
                className="px-2.5"
              >
                <span className="sr-only">Table view</span>
              </PillTab>
              <PillTab
                variant="blue"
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
                onClick={() => setRegisterOpen(true)}
              >
                Register Nurse
              </Button>
            )}
          </div>
        </div>

        {/* 4. BoardUI Table or Grid View with Skeleton Loader */}
        {viewMode === "table" ? (
          <div className="rounded-2xl border border-separator-border overflow-hidden">
            {loading ? (
              <div aria-busy="true" className="space-y-2 p-3">
                {Array.from({ length: Math.min(limit, 8) }).map((_, idx) => (
                  <div
                    key={`skeleton-nurse-${idx}`}
                    className="flex items-center justify-between gap-4 border-b border-separator-border py-3.5 px-2 last:border-b-0"
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton shape="circle" className="size-8 shrink-0" />
                      <div className="space-y-1.5">
                        <Skeleton shape="text" className="h-4 w-36" />
                        <Skeleton shape="text" className="h-3 w-44 opacity-60" />
                      </div>
                    </div>
                    <Skeleton shape="rect" className="h-6 w-24 rounded-md" />
                    <Skeleton shape="text" className="h-4 w-20" />
                    <Skeleton shape="text" className="h-4 w-20" />
                    <Skeleton shape="rect" className="h-6 w-16 rounded-md" />
                    {canDelete && (
                      <Skeleton shape="circle" className="size-8 shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <Table
                aria-label="Nurses table"
                size="md"
                selectionMode="multiple"
                selectedKeys={selectedIds}
                onSelectionChange={(keys) => {
                  if (keys === "all") {
                    setSelectedIds(new Set(visibleIds));
                  } else {
                    setSelectedIds(new Set(Array.from(keys, String)));
                  }
                }}
              >
                <TableHeader>
                  <TableColumn className="w-10">
                    <Checkbox
                      slot="selection"
                      aria-label="Select all nurses"
                    />
                  </TableColumn>
                  <TableColumn isRowHeader>Nurse</TableColumn>
                  <TableColumn>Qualifications</TableColumn>
                  <TableColumn>Status</TableColumn>
                  <TableColumn>District</TableColumn>
                  <TableColumn>Charge</TableColumn>
                  <TableColumn>Actions</TableColumn>
                </TableHeader>
                <TableBody
                  items={data.items}
                  renderEmptyState={() => (
                    <div className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto gap-2">
                        <div className="size-12 rounded-2xl bg-background-tertiary-default flex items-center justify-center text-text-tertiary">
                          <RiNurseLine className="size-6" />
                        </div>
                        <span className="text-body-medium font-semibold text-text-primary">
                          No nurses found
                        </span>
                        <p className="text-body-2-regular text-text-secondary">
                          No nurses matched your active search or filter
                          parameters.
                        </p>
                      </div>
                    </div>
                  )}
                >
                  {(nurse) => (
                    <TableRow key={nurse.id}>
                      <TableCell>
                        <Checkbox
                          slot="selection"
                          aria-label={`Select ${nurse.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3.5">
                          <Avatar
                            size="lg"
                            src={nurse.image || undefined}
                            initials={nurse.name.slice(0, 2).toUpperCase()}
                            className="size-11 text-body-medium ring-1 ring-separator-border"
                          />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setViewNurse(nurse)}
                              className="text-body-medium font-semibold text-text-primary hover:text-accent-500 transition-colors text-left truncate block"
                            >
                              {nurse.name}
                            </button>
                            <p className="text-caption-1-regular text-text-tertiary truncate">
                              {nurse.email} • {nurse.phone}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Chip color="purple" variant="bold">
                          {nurse.degrees[0]?.degree || "Registered Nurse"}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        <Chip
                          color={nurse.status === "suspended" ? "rose" : "lime"}
                          variant="bold"
                        >
                          {nurse.status === "suspended" ? "Suspended" : "Active"}
                        </Chip>
                      </TableCell>
                      <TableCell className="text-text-secondary">
                        {nurse.district || "—"}
                      </TableCell>
                      <TableCell>
                        <Chip color="neutral" variant="subtle">
                          ৳{nurse.charge.toLocaleString()}
                        </Chip>
                      </TableCell>
                      <TableCell>{renderActionsMenu(nurse)}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        ) : (
          /* Grid View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {loading ? (
              Array.from({ length: Math.min(limit, 6) }).map((_, idx) => (
                <div
                  key={`grid-skeleton-${idx}`}
                  className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-4"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton shape="circle" className="size-12 shrink-0" />
                    <div className="space-y-1.5 flex-1">
                      <Skeleton shape="text" className="h-4 w-3/4" />
                      <Skeleton shape="text" className="h-3 w-1/2" />
                    </div>
                  </div>
                  <Skeleton shape="rect" className="h-6 w-28 rounded-md" />
                </div>
              ))
            ) : data.items.length === 0 ? (
              <div className="col-span-full py-12 text-center">
                <span className="text-body-medium font-semibold text-text-primary">
                  No nurses found
                </span>
              </div>
            ) : (
              data.items.map((nurse) => (
                <div
                  key={nurse.id}
                  onClick={() => setViewNurse(nurse)}
                  className="group relative flex flex-col justify-between rounded-2xl border border-separator-border bg-background-primary-default p-4 hover:border-accent-500/40 hover:shadow-md transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        size="lg"
                        src={nurse.image || undefined}
                        initials={nurse.name.slice(0, 2).toUpperCase()}
                        className="size-12 ring-1 ring-separator-border shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="text-body-medium font-semibold text-text-primary truncate group-hover:text-accent-500 transition-colors">
                          {nurse.name}
                        </h3>
                        <p className="text-caption-1-regular text-text-tertiary truncate">
                          {nurse.email}
                        </p>
                      </div>
                    </div>

                    <div
                      className="shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {renderActionsMenu(nurse)}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Chip color="purple" variant="caption">
                      {nurse.degrees[0]?.degree || "Registered Nurse"}
                    </Chip>
                    <Chip
                      color={nurse.status === "suspended" ? "rose" : "lime"}
                      variant="caption"
                    >
                      {nurse.status === "suspended" ? "Suspended" : "Active"}
                    </Chip>
                    <Chip color="neutral" variant="caption">
                      {nurse.district}
                    </Chip>
                  </div>

                  <div className="mt-4 pt-3 border-t border-separator-border flex items-center justify-between text-caption-1-regular text-text-secondary">
                    <span>{nurse.phone}</span>
                    <span className="text-body-medium font-semibold text-text-primary">
                      ৳{nurse.charge.toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Pagination & Per-page Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-separator-border pt-4">
          <div className="flex items-center gap-3">
            <span className="text-caption-1-regular text-text-secondary">
              Showing{" "}
              <span className="font-medium text-text-primary">
                {startIndex.toLocaleString()}
              </span>{" "}
              to{" "}
              <span className="font-medium text-text-primary">
                {endIndex.toLocaleString()}
              </span>{" "}
              of{" "}
              <span className="font-medium text-text-primary">
                {data.total.toLocaleString()}
              </span>
            </span>

            <Select
              aria-label="Rows per page"
              selectedKey={String(limit)}
              onSelectionChange={(k) => handleLimitChange(Number(k) || 10)}
              size="sm"
              triggerClassName="rounded-full px-3 min-w-[95px] justify-between"
            >
              <SelectItem id="10">10 / page</SelectItem>
              <SelectItem id="25">25 / page</SelectItem>
              <SelectItem id="50">50 / page</SelectItem>
            </Select>
          </div>

          <div className="w-full sm:w-auto">
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              onChange={handlePageChange}
            />
          </div>
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedIds.size > 0 && canDelete && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-4 rounded-full border border-separator-border bg-background-primary-default px-5 py-2.5 shadow-xl">
          <span className="text-body-medium font-medium text-text-primary">
            {selectedIds.size} selected
          </span>
          <div className="h-4 w-px bg-separator-border" />
          <Button
            variant="danger"
            size="small"
            className="rounded-full"
            onClick={handleBulkDelete}
          >
            Remove Selected
          </Button>
          <Button
            variant="secondary"
            size="small"
            className="rounded-full"
            onClick={() => setSelectedIds(new Set())}
          >
            Clear
          </Button>
        </div>
      )}

      {/* View Nurse Details Sheet */}
      <DetailSheet
        isOpen={Boolean(viewNurse)}
        onOpenChange={(open) => {
          if (!open) setViewNurse(null);
        }}
        title={viewNurse?.name ?? "Nurse Profile"}
        subtitle={
          viewNurse
            ? `${viewNurse.degrees[0]?.degree || "Registered Nurse"} • ${viewNurse.district}`
            : undefined
        }
        footer={
          viewNurse ? (
            <>
              {canWrite && (
                <Button
                  variant="secondary"
                  size="small"
                  leadingIcon={RiEditLine}
                  onClick={() => {
                    const target = viewNurse;
                    setViewNurse(null);
                    openEditModal(target);
                  }}
                >
                  Edit
                </Button>
              )}
              {canDelete && (
                <Button
                  variant="danger"
                  size="small"
                  leadingIcon={RiDeleteBinLine}
                  onClick={() => {
                    setDeleteTarget(viewNurse);
                    setViewNurse(null);
                  }}
                >
                  Remove
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {viewNurse && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar
                size="lg"
                src={viewNurse.image || undefined}
                initials={viewNurse.name.slice(0, 2).toUpperCase()}
                className="size-16 text-title-2-semibold ring-2 ring-separator-border"
              />
              <div>
                <h3 className="text-title-2-semibold text-text-primary">
                  {viewNurse.name}
                </h3>
                <p className="text-body-regular text-text-secondary">
                  {viewNurse.email}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <Chip color="purple" variant="caption">
                    {viewNurse.degrees[0]?.degree || "Registered Nurse"}
                  </Chip>
                  <Chip
                    color={viewNurse.status === "suspended" ? "rose" : "lime"}
                    variant="caption"
                  >
                    {viewNurse.status === "suspended" ? "Suspended" : "Active"}
                  </Chip>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 text-body-2-regular">
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Phone
                </p>
                <p className="font-medium text-text-primary">
                  {viewNurse.phone}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Service Charge
                </p>
                <p className="font-medium text-text-primary">
                  ৳{viewNurse.charge.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  District
                </p>
                <p className="font-medium text-text-primary">
                  {viewNurse.district || "—"}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Gender &amp; DOB
                </p>
                <p className="font-medium text-text-primary">
                  {viewNurse.gender} • {viewNurse.dob || "—"}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-caption-1-medium uppercase tracking-wider text-text-tertiary">
                Academic Degrees &amp; Certifications
              </h4>
              {viewNurse.degrees.length === 0 ? (
                <p className="text-body-2-regular text-text-tertiary">
                  No degrees recorded.
                </p>
              ) : (
                <div className="space-y-2">
                  {viewNurse.degrees.map((d, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-separator-border bg-background-primary-default px-3.5 py-2.5"
                    >
                      <p className="text-body-medium font-medium text-text-primary">
                        {d.degree}
                      </p>
                      <p className="text-caption-1-regular text-text-secondary">
                        {d.institution} • {d.year}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DetailSheet>

      {/* Edit Nurse Modal */}
      <Modal
        isOpen={Boolean(editNurse)}
        onOpenChange={(open) => {
          if (!open) setEditNurse(null);
        }}
        size="sm"
        isDismissable={!editSaving}
      >
        <form onSubmit={handleEditSubmit}>
          <ModalHeader
            title="Edit Nurse"
            description="Update identity details, service district, and home-care charge."
            className="border-b border-separator-border pb-3"
          />
          <ModalBody className="space-y-4 py-4">
            <Input
              label="Full Name"
              value={editName}
              onChange={setEditName}
              isRequired
            />
            <Input
              label="Email Address"
              type="email"
              value={editEmail}
              onChange={setEditEmail}
              isRequired
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Phone"
                value={editPhone}
                onChange={setEditPhone}
                isRequired
              />
              <Input
                label="District"
                value={editDistrict}
                onChange={setEditDistrict}
                isRequired
              />
            </div>
            <Input
              label="Service Charge (৳)"
              type="number"
              value={editCharge}
              onChange={setEditCharge}
              isRequired
            />
          </ModalBody>
          <ModalFooter>
            <Button
              type="button"
              variant="secondary"
              size="medium"
              onClick={() => setEditNurse(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="medium"
              disabled={editSaving}
            >
              {editSaving ? "Saving..." : "Save Changes"}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* Register Nurse Modal */}
      {canWrite && (
        <Modal
          isOpen={registerOpen}
          onOpenChange={setRegisterOpen}
          size="xl"
          isDismissable
          className="py-6"
        >
          <ModalHeader
            title="Register Nurse"
            description="Onboard a new nurse and send onboarding login credentials via email."
            className="border-b border-separator-border px-6 pb-4"
          />
          <form
            onSubmit={handleRegisterSubmit}
            className="flex min-h-0 flex-1 flex-col"
          >
            <ModalBody className="space-y-5 px-6 py-4">
              <ImageUploadField
                folder="nurses"
                value={image}
                onChange={setImage}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  value={name}
                  onChange={setName}
                  placeholder="e.g. Ayesha Siddika"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <Input
                  label="Email"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  placeholder="nurse@meditouch.com"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <Input
                  label="Phone"
                  value={phone}
                  onChange={setPhone}
                  placeholder="+88017XXXXXXXX"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <Input
                  label="District"
                  value={district}
                  onChange={setDistrict}
                  placeholder="Dhaka"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <Input
                  label="Date of Birth"
                  type="date"
                  value={dob}
                  onChange={setDob}
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <div className="space-y-1">
                  <Label>Gender</Label>
                  <Select
                    aria-label="Gender"
                    selectedKey={gender}
                    onSelectionChange={(k) =>
                      setGender(
                        (String(k) as "Male" | "Female" | "Other") || "Female"
                      )
                    }
                    triggerClassName="rounded-full h-10 px-4 justify-between"
                  >
                    <SelectItem id="Female">Female</SelectItem>
                    <SelectItem id="Male">Male</SelectItem>
                    <SelectItem id="Other">Other</SelectItem>
                  </Select>
                </div>
                <Input
                  label="Service Charge (৳)"
                  type="number"
                  value={charge}
                  onChange={setCharge}
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                  className="sm:col-span-2"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Degrees &amp; Certifications</Label>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    leadingIcon={RiAddLine}
                    className="rounded-full"
                    onClick={() =>
                      setDegrees((prev) => [...prev, { ...EMPTY_DEGREE }])
                    }
                  >
                    Add Degree
                  </Button>
                </div>

                {degrees.map((deg, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_110px_auto] gap-2.5 items-end rounded-2xl border border-separator-border p-3"
                  >
                    <Input
                      label="Degree"
                      value={deg.degree}
                      onChange={(val) =>
                        setDegrees((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, degree: val } : d
                          )
                        )
                      }
                      placeholder="B.Sc in Nursing"
                      isRequired
                      fieldClassName="rounded-full h-9 px-3.5 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Institution"
                      value={deg.institution}
                      onChange={(val) =>
                        setDegrees((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, institution: val } : d
                          )
                        )
                      }
                      placeholder="Dhaka Nursing College"
                      isRequired
                      fieldClassName="rounded-full h-9 px-3.5 dark:border dark:border-neutral-700/80"
                    />
                    <Input
                      label="Year"
                      value={deg.year}
                      onChange={(val) =>
                        setDegrees((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, year: val } : d
                          )
                        )
                      }
                      placeholder="2020"
                      isRequired
                      fieldClassName="rounded-full h-9 px-3.5 dark:border dark:border-neutral-700/80"
                    />
                    <IconButton
                      type="button"
                      icon={RiCloseLine}
                      size="small"
                      aria-label="Remove degree"
                      disabled={degrees.length <= 1}
                      onClick={() =>
                        setDegrees((prev) => prev.filter((_, i) => i !== idx))
                      }
                    />
                  </div>
                ))}
              </div>
            </ModalBody>
            <ModalFooter className="px-6 pt-3">
              <Button
                type="button"
                variant="secondary"
                className="rounded-full px-4"
                onClick={() => setRegisterOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={submitting}
                className="rounded-full px-5"
              >
                {submitting ? "Registering..." : "Register Nurse"}
              </Button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        size="sm"
        isDismissable={!deleting}
      >
        <ModalHeader
          title="Delete Nurse Account"
          description={`Are you sure you want to permanently delete ${deleteTarget?.name ?? "this nurse"}? This also removes their linked login account and sessions.`}
          className="border-b border-separator-border pb-3"
        />
        <ModalFooter className="pt-4">
          <Button
            type="button"
            variant="secondary"
            size="medium"
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="medium"
            disabled={deleting}
            onClick={confirmDelete}
          >
            {deleting ? "Deleting..." : "Delete Account"}
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}
