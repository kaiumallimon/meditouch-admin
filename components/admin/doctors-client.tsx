"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RiAddLine,
  RiAwardLine,
  RiCoinsFill,
  RiDeleteBinLine,
  RiLayoutGridLine,
  RiMapPin2Line,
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
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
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
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Spinner } from "@/components/base/spinner/spinner";
import { PillTab, PillTabList } from "@/components/base/tabs/pill-tab";
import { toast } from "@/components/base/toast/toast";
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
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [specialization, setSpecialization] = useState<string>("all");
  const [sort, setSort] = useState<DoctorSortOption>("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // View switch
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchDoctors = useCallback(
    async (
      targetPage: number,
      targetLimit: number,
      targetQuery: string,
      targetSpec: string,
      targetSort: DoctorSortOption
    ) => {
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

        const res = await fetch(`/api/v1/admin/doctors?${sp.toString()}`);
        const json = (await res.json()) as {
          success: boolean;
          data?: PaginatedDoctorsResult;
          error?: { message: string };
        };
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.error?.message || "Failed to load doctors");
        }
        setData(json.data);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to load doctors"
        );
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
    void fetchDoctors(page, limit, debouncedSearch, specialization, sort);
  }, [page, limit, debouncedSearch, specialization, sort, fetchDoctors]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/v1/admin/doctors/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove doctor");
      toast.success("Doctor removed");
      const nextPage =
        data.items.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      void fetchDoctors(nextPage, limit, debouncedSearch, specialization, sort);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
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
    if (!image) {
      toast.error("Please upload a profile photo first.");
      return;
    }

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
        data?: { doctor: DoctorEntity; emailSent: boolean };
        error?: { message: string };
      };

      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to register doctor");
      }

      toast.success(
        json.data?.emailSent
          ? "Doctor registered & credentials emailed!"
          : "Doctor registered successfully!"
      );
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-title-1-medium text-text-primary flex items-center gap-2">
            <RiStethoscopeLine className="size-6 text-accent-500" />
            Doctors
          </h1>
          <p className="text-body-2-regular text-text-secondary mt-1">
            Manage registered doctors, filter by specialization, and onboard new
            specialists.
          </p>
        </div>
      </div>

      {/* 2. Stats Cards */}
      <StatCards variant="footer" stats={statsCards} />

      {/* 3. Search - Filter - Sort - Add */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-3xl border border-separator-border bg-background-secondary-default p-4">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <SearchField
            aria-label="Search doctors"
            placeholder="Search name, email, license, district..."
            value={searchInput}
            onChange={setSearchInput}
            size="medium"
            isLoading={loading}
            className="w-full sm:w-72"
          />

          <Select
            aria-label="Filter by specialization"
            selectedKey={specialization}
            onSelectionChange={(k) => {
              setSpecialization(String(k) || "all");
              setPage(1);
            }}
            size="md"
            triggerClassName="rounded-full h-9 px-3.5 min-w-[180px] justify-between"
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
            triggerClassName="rounded-full h-9 px-3.5 min-w-[165px] justify-between"
          >
            <SelectItem id="newest">Newest First</SelectItem>
            <SelectItem id="name_asc">Name (A–Z)</SelectItem>
            <SelectItem id="fee_asc">Fee: Low to High</SelectItem>
            <SelectItem id="fee_desc">Fee: High to Low</SelectItem>
          </Select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {canWrite && (
            <Button
              variant="primary"
              size="medium"
              leadingIcon={RiAddLine}
              className="rounded-full h-9 px-4"
              onClick={() => setRegisterOpen(true)}
            >
              Register Doctor
            </Button>
          )}
        </div>
      </div>

      {/* 4. Table / Grid Switch (icon-only) */}
      <div className="flex items-center justify-between">
        <span className="text-body-medium text-text-secondary">
          {data.total} {data.total === 1 ? "doctor" : "doctors"} found
        </span>

        <PillTabList
          aria-label="View mode"
          className="rounded-full border border-separator-border bg-background-secondary-default p-1"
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
      </div>

      {/* 5. Content (Table or Grid) with Skeleton Loader + Server-side Pagination */}
      <div className="w-full rounded-3xl border border-border-button-default bg-background-secondary-default overflow-hidden shadow-xs flex flex-col">
        {viewMode === "table" ? (
          <div className="w-full overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
            <table className="w-full text-start border-collapse min-w-[880px]">
              <thead>
                <tr className="border-b border-separator-border bg-background-tertiary-default/60 text-[11px] font-semibold text-text-secondary uppercase font-mono tracking-wider select-none">
                  <th className="py-3 px-4 sm:px-6 text-start">Doctor</th>
                  <th className="py-3 px-4 sm:px-6 text-start w-[180px]">
                    Specialization
                  </th>
                  <th className="py-3 px-4 sm:px-6 text-start w-[140px]">
                    License ID
                  </th>
                  <th className="py-3 px-4 sm:px-6 text-start w-[140px]">
                    District
                  </th>
                  <th className="py-3 px-4 sm:px-6 text-start w-[110px]">
                    Fee
                  </th>
                  {canDelete && (
                    <th className="py-3 px-4 sm:px-6 text-end w-[90px]">
                      Action
                    </th>
                  )}
                </tr>
              </thead>

              <tbody
                aria-busy={loading || undefined}
                className="divide-y divide-separator-border text-body-2-regular"
              >
                {loading ? (
                  Array.from({ length: Math.min(limit, 6) }).map((_, idx) => (
                    <tr
                      key={`skeleton-doc-${idx}`}
                      className="border-b border-separator-border/40"
                    >
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <Skeleton shape="circle" className="size-9 shrink-0" />
                          <div className="min-w-0 space-y-1.5">
                            <Skeleton shape="text" className="h-4 w-36" />
                            <Skeleton
                              shape="text"
                              className="h-3 w-48 opacity-60"
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <Skeleton
                          shape="rect"
                          className="h-6 w-28 rounded-full"
                        />
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <Skeleton shape="text" className="h-3.5 w-20" />
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <Skeleton shape="text" className="h-3.5 w-20" />
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <Skeleton shape="text" className="h-3.5 w-14" />
                      </td>
                      {canDelete && (
                        <td className="py-3.5 px-4 sm:px-6 text-end whitespace-nowrap">
                          <Skeleton
                            shape="circle"
                            className="size-8 ms-auto"
                          />
                        </td>
                      )}
                    </tr>
                  ))
                ) : data.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canDelete ? 6 : 5}
                      className="py-16 text-center"
                    >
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
                    </td>
                  </tr>
                ) : (
                  data.items.map((doc) => (
                    <tr
                      key={doc.id}
                      className="hover:bg-background-tertiary-default/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <Avatar
                            size="sm"
                            src={doc.image || undefined}
                            initials={doc.name.slice(0, 2).toUpperCase()}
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
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                        <Chip color="purple" variant="subtle">
                          {doc.specialization}
                        </Chip>
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap font-mono text-caption-1-regular text-text-secondary">
                        {doc.licenseId}
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap text-text-secondary">
                        {doc.district}
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap font-semibold text-text-primary">
                        ৳{doc.visitingFee.toLocaleString()}
                      </td>
                      {canDelete && (
                        <td className="py-3.5 px-4 sm:px-6 text-end whitespace-nowrap">
                          <IconButton
                            icon={RiDeleteBinLine}
                            size="small"
                            aria-label="Remove doctor"
                            disabled={deletingId === doc.id}
                            onClick={() => handleDelete(doc.id)}
                          />
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 sm:p-6">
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
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.items.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-separator-border bg-background-tertiary-default p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar
                          size="md"
                          src={doc.image || undefined}
                          initials={doc.name.slice(0, 2).toUpperCase()}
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
                      {canDelete && (
                        <IconButton
                          icon={RiDeleteBinLine}
                          size="small"
                          aria-label="Remove doctor"
                          disabled={deletingId === doc.id}
                          onClick={() => handleDelete(doc.id)}
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Chip color="purple" variant="subtle">
                        {doc.specialization}
                      </Chip>
                      <Chip color="neutral" variant="caption">
                        {doc.licenseId}
                      </Chip>
                    </div>

                    <div className="flex items-center justify-between border-t border-separator-border pt-3 text-body-regular">
                      <span className="text-text-secondary">{doc.district}</span>
                      <span className="font-semibold text-text-primary">
                        ৳{doc.visitingFee.toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Pagination & Per-page Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-separator-border px-4 sm:px-6 py-3.5 bg-background-secondary-default">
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
        >
          <ModalHeader
            title="Register Doctor"
            description="Provisions a Better Auth doctor account (doctor role) and stores the profile in MongoDB."
          />
          <form onSubmit={handleRegisterSubmit}>
            <ModalBody className="space-y-5">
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
            <ModalFooter>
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
    </div>
  );
}
