"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RiAddLine,
  RiAwardLine,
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
  RiStethoscopeFill,
  RiStethoscopeLine,
  RiTableLine,
} from "@remixicon/react";
import type {
  DoctorEntity,
  DoctorSortOption,
  PaginatedDoctorsResult,
} from "@/modules/doctors/doctors.types";
import { StatCards, type Stat } from "@/components/application/dashboard/stat-cards";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Checkbox } from "@/components/base/checkbox/checkbox";
import { IconButton } from "@/components/base/buttons/icon-button";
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
import { DetailSheet } from "@/components/base/sheet/detail-sheet";
import { Select, SelectItem } from "@/components/base/select/select";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Spinner } from "@/components/base/spinner/spinner";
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
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  ActivitySheet,
  type ActivitySheetTarget,
} from "@/components/admin/activity-sheet";
import { ImageUploadField } from "@/components/admin/image-upload-field";

interface DegreeForm {
  institution: string;
  passedYear: string;
  degree: string;
}

interface DoctorsClientProps {
  initialData: PaginatedDoctorsResult;
  canWrite: boolean;
  canDelete: boolean;
  openRegisterOnMount?: boolean;
}

export function DoctorsClient({
  initialData,
  canWrite,
  canDelete,
  openRegisterOnMount = false,
}: DoctorsClientProps) {
  const [data, setData] = useState<PaginatedDoctorsResult>(initialData);
  const [loading, setLoading] = useState(false);

  // Query state (server-side)
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, isDebouncing] = useDebouncedValue(
    searchInput.trim(),
    350
  );
  const [specialization, setSpecialization] = useState<string>("all");
  const [sort, setSort] = useState<DoctorSortOption>("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // View switch & selection
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [bulkSuspending, setBulkSuspending] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<
    | { type: "single"; doc: DoctorEntity }
    | { type: "bulk"; ids: string[] }
    | null
  >(null);
  const [confirmDeleting, setConfirmDeleting] = useState(false);
  const [detailDoc, setDetailDoc] = useState<DoctorEntity | null>(null);
  const [editDoc, setEditDoc] = useState<DoctorEntity | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [activityTarget, setActivityTarget] =
    useState<ActivitySheetTarget | null>(null);
  const [resettingId, setResettingId] = useState<string | null>(null);

  // Register Modal state
  const [registerOpen, setRegisterOpen] = useState(openRegisterOnMount);
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"Male" | "Female" | "Other">("Male");
  const [licenseId, setLicenseId] = useState("");
  const [docSpecialization, setDocSpecialization] = useState("");
  const [visitingFee, setVisitingFee] = useState("");
  const [image, setImage] = useState("");
  const [degrees, setDegrees] = useState<DegreeForm[]>([
    { institution: "", passedYear: "", degree: "" },
  ]);

  const isFirstRender = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const fetchDoctors = useCallback(
    async (
      targetPage: number,
      targetLimit: number,
      targetQuery: string,
      targetSpec: string,
      targetSort: DoctorSortOption
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const sp = new URLSearchParams();
        sp.set("page", String(targetPage));
        sp.set("limit", String(targetLimit));
        sp.set("sort", targetSort);
        if (targetQuery) sp.set("q", targetQuery);
        if (targetSpec && targetSpec !== "all") {
          sp.set("specialization", targetSpec);
        }

        const res = await fetch(`/api/v1/admin/doctors?${sp.toString()}`, {
          signal: controller.signal,
        });
        const json = (await res.json()) as {
          success: boolean;
          data?: PaginatedDoctorsResult;
          error?: { message: string };
        };
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error?.message || "Failed to load doctors");
        }
        setData(json.data);
        setSelectedIds(new Set());
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        toast.error(
          err instanceof Error ? err.message : "Failed to load doctors"
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchDoctors(page, limit, debouncedSearch, specialization, sort);
  }, [page, limit, debouncedSearch, specialization, sort, fetchDoctors]);

  const visibleIds = data.items.map((d) => d.id);
  const selectedOnPage = visibleIds.filter((id) => selectedIds.has(id)).length;
  const allSelected =
    visibleIds.length > 0 && selectedOnPage === visibleIds.length;
  const someSelected =
    selectedOnPage > 0 && selectedOnPage < visibleIds.length;

  function toggleSelectAll() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const id of visibleIds) next.delete(id);
      } else {
        for (const id of visibleIds) next.add(id);
      }
      return next;
    });
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setConfirmDeleting(true);
    try {
      if (deleteTarget.type === "single") {
        const id = deleteTarget.doc.id;
        setDeletingId(id);
        const res = await fetch(`/api/v1/admin/doctors/${id}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("Failed to remove doctor");
        toast.success(`${deleteTarget.doc.name} removed`);
        const nextPage =
          data.items.length === 1 && page > 1 ? page - 1 : page;
        setPage(nextPage);
        setDeleteTarget(null);
        void fetchDoctors(nextPage, limit, debouncedSearch, specialization, sort);
      } else {
        const ids = deleteTarget.ids;
        const results = await Promise.all(
          ids.map((id) =>
            fetch(`/api/v1/admin/doctors/${id}`, { method: "DELETE" })
          )
        );
        const failed = results.filter((r) => !r.ok).length;
        if (failed === results.length) {
          throw new Error("Failed to delete selected doctors");
        }
        toast.success(
          failed > 0
            ? `Deleted ${results.length - failed} doctors (${failed} failed)`
            : `Deleted ${results.length} ${results.length === 1 ? "doctor" : "doctors"}`
        );
        setSelectedIds(new Set());
        setDeleteTarget(null);
        const remaining = data.items.length - (results.length - failed);
        const nextPage = remaining <= 0 && page > 1 ? page - 1 : page;
        setPage(nextPage);
        void fetchDoctors(nextPage, limit, debouncedSearch, specialization, sort);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
      setConfirmDeleting(false);
    }
  }

  async function handleBulkSuspend() {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkSuspending(true);
    try {
      const results = await Promise.all(
        ids.map((id) =>
          fetch(`/api/v1/admin/doctors/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "suspended" }),
          })
        )
      );
      const okCount = results.filter((r) => r.ok).length;
      if (okCount === 0) {
        throw new Error("Failed to suspend selected doctors");
      }
      toast.success(
        `Suspended ${okCount} ${okCount === 1 ? "doctor" : "doctors"}`
      );
      setSelectedIds(new Set());
      void fetchDoctors(page, limit, debouncedSearch, specialization, sort);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk suspend failed");
    } finally {
      setBulkSuspending(false);
    }
  }

  async function handleToggleStatus(doc: DoctorEntity) {
    const nextStatus = doc.status === "suspended" ? "active" : "suspended";
    setTogglingId(doc.id);
    try {
      const res = await fetch(`/api/v1/admin/doctors/${doc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: DoctorEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update account status");
      }
      setData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === doc.id ? json.data! : item
        ),
      }));
      toast.success(
        nextStatus === "suspended"
          ? `${doc.name}'s account has been suspended`
          : `${doc.name}'s account has been activated`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Status update failed"
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function handleCopy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Failed to copy ${label.toLowerCase()}`);
    }
  }

  function openEditDoctor(doc: DoctorEntity) {
    setEditDoc(doc);
    setEditName(doc.name);
    setEditEmail(doc.email);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editDoc) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/v1/admin/doctors/${editDoc.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          email: editEmail.trim(),
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: DoctorEntity;
        error?: { message: string };
      };
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error?.message || "Failed to update doctor");
      }
      setData((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === editDoc.id ? json.data! : item
        ),
      }));
      if (detailDoc?.id === editDoc.id) {
        setDetailDoc(json.data);
      }
      toast.success("Doctor name & email updated");
      setEditDoc(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleSendPasswordReset(doc: DoctorEntity) {
    setResettingId(doc.id);
    try {
      const res = await fetch(`/api/v1/admin/doctors/${doc.id}/password-reset`, {
        method: "POST",
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { emailMasked?: string };
        error?: { message: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to send password reset");
      }
      toast.success(
        `Password reset email sent to ${json.data?.emailMasked || doc.email}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to send password reset"
      );
    } finally {
      setResettingId(null);
    }
  }

  function renderActionsMenu(doc: DoctorEntity) {
    const isSuspended = doc.status === "suspended";
    const isBusy =
      deletingId === doc.id ||
      togglingId === doc.id ||
      resettingId === doc.id;

    return (
      <Dropdown>
        <DropdownTrigger
          aria-label={`Actions for ${doc.name}`}
          isDisabled={isBusy}
          className="inline-flex size-8 items-center justify-center rounded-full text-foreground-icon-secondary hover:bg-background-tertiary-hover hover:text-foreground-icon-primary transition-colors disabled:opacity-50"
        >
          <RiMore2Fill className="size-4" />
        </DropdownTrigger>
        <DropdownPopover
          aria-label="Doctor actions"
          placement="bottom end"
          variant="compact"
          className="w-56"
        >
          <DropdownItem
            onSelect={() => setDetailDoc(doc)}
            className="flex items-center gap-2"
          >
            <RiEyeLine className="size-4 shrink-0" />
            <span>View Details</span>
          </DropdownItem>
          {canWrite && (
            <DropdownItem
              onSelect={() => openEditDoctor(doc)}
              className="flex items-center gap-2"
            >
              <RiEditLine className="size-4 shrink-0" />
              <span>Edit Doctor</span>
            </DropdownItem>
          )}
          <DropdownDivider />
          <DropdownItem
            onSelect={() => handleCopy(doc.email, "Email")}
            className="flex items-center gap-2"
          >
            <RiFileCopyLine className="size-4 shrink-0" />
            <span>Copy Email</span>
          </DropdownItem>
          <DropdownItem
            onSelect={() => handleCopy(doc.licenseId, "License ID")}
            className="flex items-center gap-2"
          >
            <RiFileCopyLine className="size-4 shrink-0" />
            <span>Copy License ID</span>
          </DropdownItem>
          <DropdownDivider />
          <DropdownItem
            onSelect={() =>
              setActivityTarget({
                name: doc.name,
                queryId: doc.userId || doc.id,
                subtitle: doc.specialization,
              })
            }
            className="flex items-center gap-2"
          >
            <RiHistoryLine className="size-4 shrink-0" />
            <span>View Activity</span>
          </DropdownItem>
          {canWrite && (
            <DropdownItem
              onSelect={() => void handleSendPasswordReset(doc)}
              className="flex items-center gap-2"
            >
              <RiKey2Line className="size-4 shrink-0" />
              <span>Send Password Reset</span>
            </DropdownItem>
          )}
          {(canWrite || canDelete) && <DropdownDivider />}
          {canWrite && (
            <DropdownItem
              onSelect={() => handleToggleStatus(doc)}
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
              onSelect={() => setDeleteTarget({ type: "single", doc })}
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

  function resetRegisterForm() {
    setName("");
    setEmail("");
    setPhone("");
    setDistrict("");
    setDob("");
    setGender("Male");
    setLicenseId("");
    setDocSpecialization("");
    setVisitingFee("");
    setImage("");
    setDegrees([{ institution: "", passedYear: "", degree: "" }]);
  }

  async function handleRegisterSubmit(e: React.FormEvent) {
    e.preventDefault();

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/admin/doctors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone,
          district,
          dob,
          gender,
          licenseId,
          specialization: docSpecialization,
          visitingFee: Number(visitingFee),
          image,
          degrees,
        }),
      });
      const json = (await res.json()) as {
        success: boolean;
        data?: { doctor: DoctorEntity; emailSent: boolean; emailNote?: string };
        error?: { message: string };
      };

      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to register doctor");
      }

      if (json.data?.emailSent) {
        toast.success("Doctor registered & credentials emailed!");
      } else {
        toast.success("Doctor registered successfully.");
        toast.warning(
          json.data?.emailNote
            ? `Credentials email failed: ${json.data.emailNote}`
            : "Credentials email could not be sent."
        );
      }
      setRegisterOpen(false);
      resetRegisterForm();
      setPage(1);
      void fetchDoctors(1, limit, debouncedSearch, specialization, sort);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to register");
    } finally {
      setSubmitting(false);
    }
  }

  const statsCards: Stat[] = [
    {
      icon: RiStethoscopeFill,
      label: "Total Doctors",
      value: data.stats.totalDoctors.toString(),
      delta: "Active",
      deltaColor: "lime",
      tone: "purple",
      caption: "Verified medical specialists",
    },
    {
      icon: RiAwardLine,
      label: "Specializations",
      value: data.stats.specializationsCount.toString(),
      delta: "Fields",
      deltaColor: "neutral",
      tone: "blue",
      caption: "Distinct medical departments",
    },
    {
      icon: RiCoinsFill,
      label: "Avg. Visiting Fee",
      value: `৳${data.stats.avgFee.toLocaleString()}`,
      delta: "Consultation",
      deltaColor: "lime",
      tone: "orange",
      caption: "Mean doctor consultation fee",
    },
    {
      icon: RiMapPin2Line,
      label: "Districts Covered",
      value: data.stats.districtsCount.toString(),
      delta: "Locations",
      deltaColor: "neutral",
      tone: "emerald",
      caption: "Active service districts",
    },
  ];

  const startIndex = data.total === 0 ? 0 : (data.page - 1) * data.limit + 1;
  const endIndex = Math.min(data.page * data.limit, data.total);

  return (
    <div className="w-full space-y-6 pb-12">
      {/* 1. Header */}
      <PageHeader
        title="Doctors"
        subtitle="Manage registered doctors, filter by specialization, and onboard new specialists."
      />

      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Doctors" }]} />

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
              {data.total} {data.total === 1 ? "doctor" : "doctors"}
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <Select
              aria-label="Filter by specialization"
              selectedKey={specialization}
              onSelectionChange={(k) => {
                setSpecialization(String(k) || "all");
                setPage(1);
              }}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[170px] justify-between"
            >
              <SelectItem id="all">All Specializations</SelectItem>
              {data.stats.specializations.map((spec) => (
                <SelectItem key={spec} id={spec}>
                  {spec}
                </SelectItem>
              ))}
            </Select>

            <Select
              aria-label="Sort doctors"
              selectedKey={sort}
              onSelectionChange={(k) => {
                setSort((String(k) as DoctorSortOption) || "newest");
                setPage(1);
              }}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[155px] justify-between"
            >
              <SelectItem id="newest">Newest First</SelectItem>
              <SelectItem id="name_asc">Name (A–Z)</SelectItem>
              <SelectItem id="fee_asc">Fee: Low to High</SelectItem>
              <SelectItem id="fee_desc">Fee: High to Low</SelectItem>
            </Select>

            <SearchField
              aria-label="Search doctors"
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
                Register Doctor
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
                    key={`skeleton-doc-${idx}`}
                    className="flex items-center justify-between gap-4 border-b border-separator-border py-3.5 px-2 last:border-b-0"
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton shape="circle" className="size-8 shrink-0" />
                      <div className="space-y-1.5">
                        <Skeleton shape="text" className="h-4 w-36" />
                        <Skeleton shape="text" className="h-3 w-44 opacity-60" />
                      </div>
                    </div>
                    <Skeleton shape="rect" className="h-6 w-28 rounded-md" />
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
                aria-label="Doctors table"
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
                      aria-label="Select all doctors"
                    />
                  </TableColumn>
                  <TableColumn isRowHeader>Doctor</TableColumn>
                  <TableColumn>Specialization</TableColumn>
                  <TableColumn>Status</TableColumn>
                  <TableColumn>License ID</TableColumn>
                  <TableColumn>District</TableColumn>
                  <TableColumn>Fee</TableColumn>
                  <TableColumn>Actions</TableColumn>
                </TableHeader>
                <TableBody
                  items={data.items}
                  renderEmptyState={() => (
                    <div className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center max-w-sm mx-auto gap-2">
                        <div className="size-12 rounded-2xl bg-background-tertiary-default flex items-center justify-center text-text-tertiary">
                          <RiStethoscopeLine className="size-6" />
                        </div>
                        <span className="text-body-medium font-semibold text-text-primary">
                          No doctors found
                        </span>
                        <p className="text-body-2-regular text-text-secondary">
                          No doctors matched your active search or filter
                          parameters.
                        </p>
                      </div>
                    </div>
                  )}
                >
                  {(doc) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <Checkbox
                          slot="selection"
                          aria-label={`Select ${doc.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3.5">
                          <Avatar
                            size="lg"
                            src={doc.image || undefined}
                            initials={doc.name.slice(0, 2).toUpperCase()}
                            className="size-11 text-body-medium ring-1 ring-separator-border"
                          />
                          <div className="min-w-0">
                            <div className="text-body-medium font-medium text-text-primary">
                              {doc.name}
                            </div>
                            <div className="text-caption-1-regular text-text-tertiary">
                              {doc.email} • {doc.phone}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Chip color="purple" variant="bold">
                          {doc.specialization}
                        </Chip>
                      </TableCell>
                      <TableCell>
                        <Chip
                          color={doc.status === "suspended" ? "rose" : "lime"}
                          variant="bold"
                        >
                          {doc.status === "suspended" ? "Suspended" : "Active"}
                        </Chip>
                      </TableCell>
                      <TableCell className="font-mono text-caption-1-regular text-text-secondary">
                        {doc.licenseId}
                      </TableCell>
                      <TableCell className="text-text-secondary">
                        {doc.district}
                      </TableCell>
                      <TableCell>
                        <Chip color="neutral" variant="subtle">
                          ৳{doc.visitingFee.toLocaleString()}
                        </Chip>
                      </TableCell>
                      <TableCell>{renderActionsMenu(doc)}</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </div>
        ) : (
          <div>
            {loading ? (
              <div
                aria-busy="true"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
              >
                {Array.from({ length: Math.min(limit, 6) }).map((_, i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-separator-border p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <Skeleton shape="circle" className="size-11 shrink-0" />
                      <div className="space-y-1.5 flex-1">
                        <Skeleton shape="text" className="h-4 w-32" />
                        <Skeleton shape="text" className="h-3 w-40" />
                      </div>
                    </div>
                    <Skeleton shape="rect" className="h-6 w-28 rounded-full" />
                    <div className="flex justify-between pt-2">
                      <Skeleton shape="text" className="h-4 w-20" />
                      <Skeleton shape="text" className="h-4 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            ) : data.items.length === 0 ? (
              <div className="py-12 text-center">
                <div className="flex flex-col items-center justify-center max-w-sm mx-auto gap-2">
                  <div className="size-12 rounded-2xl bg-background-tertiary-default flex items-center justify-center text-text-tertiary">
                    <RiStethoscopeLine className="size-6" />
                  </div>
                  <span className="text-body-medium font-semibold text-text-primary">
                    No doctors found
                  </span>
                  <p className="text-body-2-regular text-text-secondary">
                    No doctors matched your active search or filter parameters.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <Checkbox
                    isSelected={allSelected}
                    isIndeterminate={someSelected}
                    onChange={toggleSelectAll}
                    size="sm"
                  >
                    <span className="text-caption-1-medium text-text-secondary">
                      {allSelected
                        ? "All selected on this page"
                        : someSelected
                          ? `${selectedOnPage} selected on this page`
                          : "Select all on this page"}
                    </span>
                  </Checkbox>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {data.items.map((doc) => {
                    const isChecked = selectedIds.has(doc.id);
                    return (
                      <div
                        key={doc.id}
                        className={`flex flex-col justify-between gap-4 rounded-2xl border bg-background-tertiary-default p-4 transition-colors ${
                          isChecked
                            ? "border-accent-500/70 ring-1 ring-accent-500/30"
                            : "border-separator-border"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <Checkbox
                              aria-label={`Select ${doc.name}`}
                              isSelected={isChecked}
                              onChange={() => toggleSelectOne(doc.id)}
                            />
                            <Avatar
                              size="lg"
                              src={doc.image || undefined}
                              initials={doc.name.slice(0, 2).toUpperCase()}
                              className="size-14 text-title-2-semibold ring-1 ring-separator-border"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-body-medium font-semibold text-text-primary">
                                {doc.name}
                              </p>
                              <p className="truncate text-caption-1-regular text-text-tertiary">
                                {doc.email}
                              </p>
                              <p className="text-caption-1-regular text-text-tertiary">
                                {doc.phone}
                              </p>
                            </div>
                          </div>
                          {renderActionsMenu(doc)}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Chip color="purple" variant="bold">
                            {doc.specialization}
                          </Chip>
                          <Chip
                            color={doc.status === "suspended" ? "rose" : "lime"}
                            variant="bold"
                          >
                            {doc.status === "suspended" ? "Suspended" : "Active"}
                          </Chip>
                          <Chip color="neutral" variant="caption">
                            {doc.licenseId}
                          </Chip>
                        </div>

                        <div className="flex items-center justify-between border-t border-separator-border pt-3 text-body-regular">
                          <span className="text-text-secondary">{doc.district}</span>
                          <Chip color="neutral" variant="subtle">
                            ৳{doc.visitingFee.toLocaleString()}
                          </Chip>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Pagination & Per-page Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-separator-border pt-4">
          <div className="flex items-center gap-3">
            <span className="text-caption-1-regular text-text-secondary">
              Showing {startIndex}–{endIndex} of {data.total}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-caption-1-regular text-text-tertiary">
                Per page
              </span>
              <Select
                aria-label="Rows per page"
                selectedKey={String(limit)}
                onSelectionChange={(k) => {
                  const nextLimit = Number(k) || 10;
                  setLimit(nextLimit);
                  setPage(1);
                }}
                size="md"
                triggerClassName="rounded-full h-9 px-3 min-w-[74px] justify-between"
              >
                <SelectItem id="5">5</SelectItem>
                <SelectItem id="10">10</SelectItem>
                <SelectItem id="20">20</SelectItem>
                <SelectItem id="50">50</SelectItem>
              </Select>
            </div>
          </div>

          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(p) => setPage(p)}
          />
        </div>
      </div>

      {/* Register Doctor Modal */}
      {canWrite && (
        <Modal
          isOpen={registerOpen}
          onOpenChange={setRegisterOpen}
          size="xl"
          isDismissable
          className="py-6"
        >
          <ModalHeader
            title="Register Doctor"
            description="Provisions a Better Auth doctor account (doctor role) and stores the profile in MongoDB."
            className="border-b border-separator-border px-6 pb-4"
          />
          <form onSubmit={handleRegisterSubmit} className="flex min-h-0 flex-1 flex-col">
            <ModalBody className="space-y-5 px-6 py-4">
              <ImageUploadField
                folder="doctors"
                value={image}
                onChange={setImage}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  value={name}
                  onChange={setName}
                  placeholder="Dr. John Doe"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <Input
                  label="Email"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  placeholder="doctor@meditouch.com"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <Input
                  label="Phone"
                  value={phone}
                  onChange={setPhone}
                  placeholder="+8801..."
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
                <Select
                  label="Gender"
                  selectedKey={gender}
                  onSelectionChange={(k) =>
                    setGender(
                      (String(k) as "Male" | "Female" | "Other") || "Male"
                    )
                  }
                  className="w-full"
                  triggerClassName="w-full rounded-full h-10 px-4 justify-between"
                >
                  <SelectItem id="Male">Male</SelectItem>
                  <SelectItem id="Female">Female</SelectItem>
                  <SelectItem id="Other">Other</SelectItem>
                </Select>
                <Input
                  label="BMDC / License ID"
                  value={licenseId}
                  onChange={setLicenseId}
                  placeholder="A-12345"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <Input
                  label="Specialization"
                  value={docSpecialization}
                  onChange={setDocSpecialization}
                  placeholder="Cardiology"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
                <Input
                  label="Visiting Fee (৳)"
                  type="number"
                  value={visitingFee}
                  onChange={setVisitingFee}
                  placeholder="800"
                  isRequired
                  fieldClassName="rounded-full h-10 px-4"
                />
              </div>

              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <Label>Medical Degrees</Label>
                  <Button
                    type="button"
                    variant="secondary"
                    size="small"
                    leadingIcon={RiAddLine}
                    className="rounded-full px-3"
                    onClick={() =>
                      setDegrees((prev) => [
                        ...prev,
                        { institution: "", passedYear: "", degree: "" },
                      ])
                    }
                  >
                    Add Degree
                  </Button>
                </div>

                {degrees.map((deg, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 sm:grid-cols-[1fr_110px_1fr_auto] items-end rounded-2xl border border-separator-border p-3"
                  >
                    <Input
                      label="Institution"
                      value={deg.institution}
                      onChange={(v) =>
                        setDegrees((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, institution: v } : d
                          )
                        )
                      }
                      placeholder="Dhaka Medical College"
                      isRequired
                      fieldClassName="rounded-full h-9 px-3.5"
                    />
                    <Input
                      label="Year"
                      value={deg.passedYear}
                      onChange={(v) =>
                        setDegrees((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, passedYear: v } : d
                          )
                        )
                      }
                      placeholder="2018"
                      isRequired
                      fieldClassName="rounded-full h-9 px-3.5"
                    />
                    <Input
                      label="Degree"
                      value={deg.degree}
                      onChange={(v) =>
                        setDegrees((prev) =>
                          prev.map((d, i) =>
                            i === idx ? { ...d, degree: v } : d
                          )
                        )
                      }
                      placeholder="MBBS"
                      isRequired
                      fieldClassName="rounded-full h-9 px-3.5"
                    />
                    <IconButton
                      type="button"
                      icon={RiDeleteBinLine}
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
                {submitting ? (
                  <span className="inline-flex items-center gap-2">
                    <Spinner size="sm" />
                    Registering...
                  </span>
                ) : (
                  "Register Doctor"
                )}
              </Button>
            </ModalFooter>
          </form>
        </Modal>
      )}

      {/* Floating Bulk Action Bar */}
      {selectedIds.size > 0 && (
        <div
          role="region"
          aria-label="Bulk selection actions"
          className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-separator-border bg-background-secondary-default/95 px-4 py-2.5 shadow-xl backdrop-blur-md"
        >
          <span className="text-body-medium font-semibold text-text-primary whitespace-nowrap pl-1">
            {selectedIds.size} selected
          </span>

          <div className="h-4 w-px bg-separator-border" aria-hidden />

          {canWrite && (
            <Button
              type="button"
              variant="secondary"
              size="small"
              leadingIcon={RiForbidLine}
              disabled={bulkSuspending || confirmDeleting}
              onClick={handleBulkSuspend}
              className="rounded-full px-3.5"
            >
              {bulkSuspending ? "Suspending..." : "Suspend"}
            </Button>
          )}

          {canDelete && (
            <Button
              type="button"
              variant="danger"
              size="small"
              leadingIcon={RiDeleteBinLine}
              disabled={bulkSuspending || confirmDeleting}
              onClick={() =>
                setDeleteTarget({ type: "bulk", ids: Array.from(selectedIds) })
              }
              className="rounded-full px-3.5"
            >
              Delete
            </Button>
          )}

          <IconButton
            icon={RiCloseLine}
            size="small"
            aria-label="Clear selection"
            onClick={() => setSelectedIds(new Set())}
          />
        </div>
      )}

      {/* Delete Confirmation Modal (Single & Bulk) */}
      <Modal
        isOpen={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !confirmDeleting) setDeleteTarget(null);
        }}
        size="sm"
        isDismissable={!confirmDeleting}
      >
        <ModalHeader
          title={
            deleteTarget?.type === "bulk"
              ? `Delete ${deleteTarget.ids.length} ${deleteTarget.ids.length === 1 ? "Doctor" : "Doctors"}?`
              : "Delete Doctor?"
          }
          className="border-b border-separator-border pb-3"
        />
        <ModalBody className="py-4">
          <p className="text-body-regular text-text-secondary">
            {deleteTarget?.type === "bulk"
              ? `Are you sure you want to permanently delete ${deleteTarget.ids.length} selected ${deleteTarget.ids.length === 1 ? "doctor" : "doctors"}? Their accounts and profiles will be removed and cannot be recovered.`
              : `Are you sure you want to permanently delete ${deleteTarget?.doc.name ?? "this doctor"}? Their account and profile will be removed and cannot be recovered.`}
          </p>
        </ModalBody>
        <ModalFooter className="border-t border-separator-border pt-3">
          <Button
            type="button"
            variant="secondary"
            disabled={confirmDeleting}
            onClick={() => setDeleteTarget(null)}
            className="rounded-full px-4"
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={confirmDeleting}
            onClick={handleConfirmDelete}
            className="rounded-full px-5"
          >
            {confirmDeleting ? (
              <span className="inline-flex items-center gap-2">
                <Spinner size="sm" />
                Deleting...
              </span>
            ) : (
              "Confirm Delete"
            )}
          </Button>
        </ModalFooter>
      </Modal>

      {/* Doctor Details Sheet (Right sheet on md+, Modal on mobile) */}
      <DetailSheet
        isOpen={detailDoc !== null}
        onOpenChange={(open) => {
          if (!open) setDetailDoc(null);
        }}
        title={detailDoc?.name ?? "Doctor Details"}
        subtitle={detailDoc?.specialization}
        footer={
          detailDoc ? (
            <>
              {canWrite && (
                <Button
                  type="button"
                  variant="secondary"
                  size="small"
                  leadingIcon={RiEditLine}
                  onClick={() => {
                    const target = detailDoc;
                    setDetailDoc(null);
                    openEditDoctor(target);
                  }}
                  className="rounded-full px-4"
                >
                  Edit Name / Email
                </Button>
              )}
              <Button
                type="button"
                variant="primary"
                size="small"
                onClick={() => setDetailDoc(null)}
                className="rounded-full px-4"
              >
                Close
              </Button>
            </>
          ) : undefined
        }
      >
        {detailDoc && (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <Avatar
                size="lg"
                src={detailDoc.image || undefined}
                initials={detailDoc.name.slice(0, 2).toUpperCase()}
                className="size-16 text-title-2-semibold ring-1 ring-separator-border"
              />
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip color="purple" variant="bold">
                    {detailDoc.specialization}
                  </Chip>
                  <Chip
                    color={detailDoc.status === "suspended" ? "rose" : "lime"}
                    variant="bold"
                  >
                    {detailDoc.status === "suspended" ? "Suspended" : "Active"}
                  </Chip>
                </div>
                <p className="truncate text-body-regular text-text-secondary">
                  {detailDoc.email}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4 text-body-regular">
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  License ID
                </p>
                <p className="font-mono text-body-medium text-text-primary mt-0.5">
                  {detailDoc.licenseId}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Visiting Fee
                </p>
                <p className="text-body-medium text-text-primary mt-0.5">
                  ৳{detailDoc.visitingFee.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Phone
                </p>
                <p className="text-body-medium text-text-primary mt-0.5">
                  {detailDoc.phone || "—"}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  District
                </p>
                <p className="text-body-medium text-text-primary mt-0.5">
                  {detailDoc.district || "—"}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Gender
                </p>
                <p className="text-body-medium text-text-primary mt-0.5">
                  {detailDoc.gender}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Date of Birth
                </p>
                <p className="text-body-medium text-text-primary mt-0.5">
                  {detailDoc.dob || "—"}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-body-medium font-semibold text-text-primary">
                Degrees &amp; Qualifications
              </h3>
              {detailDoc.degrees.length === 0 ? (
                <p className="text-body-regular text-text-tertiary">
                  No degrees listed.
                </p>
              ) : (
                <div className="space-y-2">
                  {detailDoc.degrees.map((deg, idx) => (
                    <div
                      key={`${deg.degree}-${idx}`}
                      className="flex items-center justify-between rounded-2xl border border-separator-border bg-background-tertiary-default px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-body-medium font-medium text-text-primary">
                          {deg.degree}
                        </p>
                        <p className="truncate text-caption-1-regular text-text-tertiary">
                          {deg.institution}
                        </p>
                      </div>
                      <Chip color="neutral" variant="subtle">
                        {deg.passedYear}
                      </Chip>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DetailSheet>

      {/* Edit Doctor Modal (Name & Email only) */}
      <Modal
        isOpen={editDoc !== null}
        onOpenChange={(open) => {
          if (!open && !savingEdit) setEditDoc(null);
        }}
        size="sm"
        isDismissable={!savingEdit}
      >
        <form onSubmit={handleSaveEdit}>
          <ModalHeader
            title="Edit Doctor"
            className="border-b border-separator-border pb-3"
          />
          <ModalBody className="space-y-4 py-4">
            <Input
              label="Full Name"
              value={editName}
              onChange={setEditName}
              placeholder="Dr. Full Name"
              isRequired
            />
            <Input
              label="Email Address"
              type="email"
              value={editEmail}
              onChange={setEditEmail}
              placeholder="doctor@example.com"
              isRequired
            />
          </ModalBody>
          <ModalFooter className="border-t border-separator-border pt-3">
            <Button
              type="button"
              variant="secondary"
              disabled={savingEdit}
              onClick={() => setEditDoc(null)}
              className="rounded-full px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={savingEdit}
              className="rounded-full px-5"
            >
              {savingEdit ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size="sm" />
                  Saving...
                </span>
              ) : (
                "Save Changes"
              )}
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      <ActivitySheet
        target={activityTarget}
        onClose={() => setActivityTarget(null)}
      />
    </div>
  );
}
