"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  RiCheckDoubleLine,
  RiCloseCircleLine,
  RiExternalLinkLine,
  RiEyeLine,
  RiFileTextLine,
  RiMore2Fill,
  RiShieldCheckLine,
  RiTimeLine,
  RiUserSearchLine,
} from "@remixicon/react";
import {
  StatCards,
  type Stat,
} from "@/components/application/dashboard/stat-cards";
import { QualificationsTimeline } from "@/components/admin/qualifications-timeline";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import {
  Dropdown,
  DropdownDivider,
  DropdownItem,
  DropdownPopover,
  DropdownTrigger,
} from "@/components/base/dropdown/dropdown";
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
import { toast } from "@/components/base/toast/toast";
import { Breadcrumbs, PageHeader } from "@/components/layout/page-header";
import type {
  DoctorApplicationEntity,
  DoctorApplicationSortOption,
  DoctorApplicationStatus,
  PaginatedDoctorApplicationsResult,
} from "@/modules/doctor-applications/doctor-applications.types";

interface DoctorRequestsClientProps {
  initialData: PaginatedDoctorApplicationsResult;
  canWrite: boolean;
}

const STATUS_CHIP: Record<
  DoctorApplicationStatus,
  { label: string; color: "orange" | "lime" | "rose" }
> = {
  pending: { label: "Pending Review", color: "orange" },
  approved: { label: "Approved", color: "lime" },
  declined: { label: "Declined", color: "rose" },
};

export function DoctorRequestsClient({
  initialData,
  canWrite,
}: DoctorRequestsClientProps) {
  const [data, setData] = useState<PaginatedDoctorApplicationsResult>(initialData);
  const [loading, setLoading] = useState(false);

  const [page, setPage] = useState(initialData.page);
  const [limit, setLimit] = useState(initialData.limit);
  const [statusFilter, setStatusFilter] = useState<
    DoctorApplicationStatus | "all"
  >("pending");
  const [sort, setSort] = useState<DoctorApplicationSortOption>("newest");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Review Sheet & Action Modals
  const [selectedApp, setSelectedApp] =
    useState<DoctorApplicationEntity | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [declineTarget, setDeclineTarget] =
    useState<DoctorApplicationEntity | null>(null);
  const [declineReason, setDeclineReason] = useState("");
  const [declining, setDeclining] = useState(false);

  const isFirstRender = useRef(true);
  const isDebouncing = searchInput !== debouncedSearch;

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchApplications = useCallback(
    async (
      targetPage: number,
      targetLimit: number,
      targetStatus: DoctorApplicationStatus | "all",
      targetSearch: string,
      targetSort: DoctorApplicationSortOption
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: String(targetLimit),
          status: targetStatus,
          sort: targetSort,
        });
        if (targetSearch.trim()) params.set("q", targetSearch.trim());

        const res = await fetch(
          `/api/v1/admin/doctor-applications?${params.toString()}`
        );
        const json = (await res.json()) as {
          success: boolean;
          data?: PaginatedDoctorApplicationsResult;
          error?: { message?: string };
        };
        if (res.ok && json.success && json.data) {
          setData(json.data);
        } else {
          toast.error(json.error?.message || "Failed to load applications");
        }
      } catch {
        toast.error("Failed to fetch doctor applications");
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
    void fetchApplications(page, limit, statusFilter, debouncedSearch, sort);
  }, [page, limit, statusFilter, debouncedSearch, sort, fetchApplications]);

  async function openApplicationDetail(app: DoctorApplicationEntity) {
    setSelectedApp(app);
    setDetailLoading(true);
    try {
      const res = await fetch(
        `/api/v1/admin/doctor-applications/${encodeURIComponent(app.id)}`
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: DoctorApplicationEntity;
      };
      if (res.ok && json.success && json.data) {
        setSelectedApp(json.data);
      }
    } catch {
      // Keep preview data
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleApprove(app: DoctorApplicationEntity) {
    setApprovingId(app.id);
    try {
      const res = await fetch(
        `/api/v1/admin/doctor-applications/${encodeURIComponent(app.id)}/approve`,
        { method: "POST" }
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: { emailSent: boolean; emailNote?: string };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to approve application");
      }

      if (json.data?.emailSent) {
        toast.success(`${app.name} approved & credentials emailed!`);
      } else {
        toast.success(`${app.name} approved and added to Doctors!`);
        if (json.data?.emailNote) {
          toast.warning(`Email note: ${json.data.emailNote}`);
        }
      }

      setSelectedApp(null);
      await fetchApplications(page, limit, statusFilter, debouncedSearch, sort);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setApprovingId(null);
    }
  }

  async function handleDeclineSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!declineTarget) return;
    setDeclining(true);
    try {
      const res = await fetch(
        `/api/v1/admin/doctor-applications/${encodeURIComponent(declineTarget.id)}/decline`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: declineReason.trim() }),
        }
      );
      const json = (await res.json()) as {
        success: boolean;
        data?: { emailSent: boolean };
        error?: { message?: string };
      };
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Failed to decline application");
      }
      toast.success(
        json.data?.emailSent
          ? `Declined ${declineTarget.name} & sent notification email.`
          : `Declined ${declineTarget.name}.`
      );
      setDeclineTarget(null);
      setDeclineReason("");
      setSelectedApp(null);
      await fetchApplications(page, limit, statusFilter, debouncedSearch, sort);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Decline failed");
    } finally {
      setDeclining(false);
    }
  }

  const statsCards: Stat[] = [
    {
      icon: RiTimeLine,
      label: "Pending Review",
      value: data.stats.pending.toString(),
      delta: "Queue",
      deltaColor: data.stats.pending > 0 ? "rose" : "neutral",
      tone: "orange",
      caption: "Awaiting credential verification",
    },
    {
      icon: RiCheckDoubleLine,
      label: "Approved",
      value: data.stats.approved.toString(),
      delta: "Onboarded",
      deltaColor: "lime",
      tone: "emerald",
      caption: "Verified & provisioned doctors",
    },
    {
      icon: RiCloseCircleLine,
      label: "Declined",
      value: data.stats.declined.toString(),
      delta: "Rejected",
      deltaColor: "rose",
      tone: "purple",
      caption: "Applications rejected with feedback",
    },
    {
      icon: RiShieldCheckLine,
      label: "Total Applications",
      value: data.stats.total.toString(),
      delta: "All Time",
      deltaColor: "neutral",
      tone: "blue",
      caption: "Public registration submissions",
    },
  ];

  const startIndex = data.total === 0 ? 0 : (data.page - 1) * data.limit + 1;
  const endIndex = Math.min(data.page * data.limit, data.total);

  return (
    <div className="w-full space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <PageHeader
          title="Doctor Verification Requests"
          subtitle="Review public doctor registrations, verify BMDC & KYC documents, and approve or decline onboarding."
        />
        <Link
          href="/doctor-register"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-full border border-separator-border bg-background-secondary-default px-4 py-2 text-caption-1-medium text-text-primary hover:border-accent-500/50 transition-colors shrink-0 self-start"
        >
          <span>Public Form</span>
          <RiExternalLinkLine className="size-3.5" />
        </Link>
      </div>

      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Doctors", href: "/doctors" },
          { label: "Verification Requests" },
        ]}
      />

      <StatCards variant="footer" stats={statsCards} />

      <div className="w-full rounded-3xl border border-separator-border bg-background-secondary-default p-4 sm:p-5 flex flex-col gap-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <p className="text-caption-1-regular text-text-tertiary">
              Total Results
            </p>
            <p className="text-body-medium font-semibold text-text-primary">
              {data.total} {data.total === 1 ? "application" : "applications"}
            </p>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <Select
              aria-label="Filter by status"
              selectedKey={statusFilter}
              onSelectionChange={(k) => {
                setStatusFilter(
                  (String(k) as DoctorApplicationStatus | "all") || "all"
                );
                setPage(1);
              }}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[165px] justify-between"
            >
              <SelectItem id="pending">Pending Review</SelectItem>
              <SelectItem id="all">All Statuses</SelectItem>
              <SelectItem id="approved">Approved</SelectItem>
              <SelectItem id="declined">Declined</SelectItem>
            </Select>

            <Select
              aria-label="Sort applications"
              selectedKey={sort}
              onSelectionChange={(k) => {
                setSort(
                  (String(k) as DoctorApplicationSortOption) || "newest"
                );
                setPage(1);
              }}
              size="md"
              triggerClassName="rounded-full h-9 px-3.5 min-w-[155px] justify-between"
            >
              <SelectItem id="newest">Newest First</SelectItem>
              <SelectItem id="oldest">Oldest First</SelectItem>
              <SelectItem id="name_asc">Name (A–Z)</SelectItem>
            </Select>

            <SearchField
              aria-label="Search applications"
              placeholder="Search name, email, BMDC..."
              value={searchInput}
              onChange={setSearchInput}
              size="medium"
              isLoading={isDebouncing || loading}
              className="w-full sm:w-64"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-separator-border overflow-hidden">
          {loading ? (
            <div aria-busy="true" className="space-y-2 p-3">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={`req-skel-${idx}`}
                  className="flex items-center justify-between gap-4 border-b border-separator-border py-3.5 px-2 last:border-b-0"
                >
                  <div className="flex items-center gap-3">
                    <Skeleton shape="circle" className="size-9 shrink-0" />
                    <div className="space-y-1.5">
                      <Skeleton shape="text" className="h-4 w-36" />
                      <Skeleton shape="text" className="h-3 w-44 opacity-60" />
                    </div>
                  </div>
                  <Skeleton shape="rect" className="h-6 w-24 rounded-md" />
                  <Skeleton shape="rect" className="h-6 w-24 rounded-md" />
                </div>
              ))}
            </div>
          ) : (
            <Table aria-label="Doctor verification requests table" size="md">
              <TableHeader>
                <TableColumn isRowHeader>Applicant</TableColumn>
                <TableColumn>Specialization</TableColumn>
                <TableColumn>License ID</TableColumn>
                <TableColumn>Affiliation</TableColumn>
                <TableColumn>Status</TableColumn>
                <TableColumn>Submitted</TableColumn>
                <TableColumn>Actions</TableColumn>
              </TableHeader>
              <TableBody
                items={data.items}
                renderEmptyState={() => (
                  <div className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center max-w-sm mx-auto gap-2">
                      <div className="size-12 rounded-2xl bg-background-tertiary-default flex items-center justify-center text-text-tertiary">
                        <RiUserSearchLine className="size-6" />
                      </div>
                      <span className="text-body-medium font-semibold text-text-primary">
                        No verification requests
                      </span>
                      <p className="text-body-2-regular text-text-secondary">
                        No doctor applications match your current status filter
                        or search query.
                      </p>
                    </div>
                  </div>
                )}
              >
                {(app) => {
                  const chip = STATUS_CHIP[app.status];
                  return (
                    <TableRow key={app.id}>
                      <TableCell>
                        <div className="flex items-center gap-3.5">
                          <Avatar
                            size="lg"
                            src={app.image || undefined}
                            initials={app.name.slice(0, 2).toUpperCase()}
                            className="size-11 ring-1 ring-separator-border"
                          />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => void openApplicationDetail(app)}
                              className="text-body-medium font-semibold text-text-primary hover:text-accent-500 transition-colors text-left truncate block"
                            >
                              {app.name}
                            </button>
                            <p className="text-caption-1-regular text-text-tertiary truncate">
                              {app.email} • {app.phone}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Chip color="purple" variant="bold">
                          {app.specialization}
                        </Chip>
                      </TableCell>
                      <TableCell className="font-mono text-caption-1-regular text-text-secondary">
                        {app.licensingAuthority}: {app.licenseId}
                      </TableCell>
                      <TableCell className="text-text-secondary max-w-[200px] truncate">
                        {app.hospitalAffiliation}
                      </TableCell>
                      <TableCell>
                        <Chip color={chip.color} variant="bold">
                          {chip.label}
                        </Chip>
                      </TableCell>
                      <TableCell className="text-caption-1-regular text-text-tertiary">
                        {new Date(app.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Dropdown>
                          <DropdownTrigger
                            aria-label={`Actions for ${app.name}`}
                            className="inline-flex size-8 items-center justify-center rounded-full text-foreground-icon-secondary hover:bg-background-tertiary-hover hover:text-foreground-icon-primary transition-colors"
                          >
                            <RiMore2Fill className="size-4" />
                          </DropdownTrigger>
                          <DropdownPopover
                            aria-label="Application actions"
                            placement="bottom end"
                            variant="compact"
                            className="w-52"
                          >
                            <DropdownItem
                              onSelect={() => void openApplicationDetail(app)}
                              className="flex items-center gap-2"
                            >
                              <RiEyeLine className="size-4 shrink-0" />
                              <span>Inspect Credentials</span>
                            </DropdownItem>
                            {canWrite && app.status === "pending" && (
                              <>
                                <DropdownDivider />
                                <DropdownItem
                                  onSelect={() => void handleApprove(app)}
                                  className="flex items-center gap-2 text-status-lime-text"
                                >
                                  <RiCheckDoubleLine className="size-4 shrink-0" />
                                  <span>Approve &amp; Onboard</span>
                                </DropdownItem>
                                <DropdownItem
                                  onSelect={() => {
                                    setDeclineTarget(app);
                                    setDeclineReason("");
                                  }}
                                  className="flex items-center gap-2 text-text-error-primary"
                                >
                                  <RiCloseCircleLine className="size-4 shrink-0" />
                                  <span>Decline Request</span>
                                </DropdownItem>
                              </>
                            )}
                          </DropdownPopover>
                        </Dropdown>
                      </TableCell>
                    </TableRow>
                  );
                }}
              </TableBody>
            </Table>
          )}
        </div>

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
              onSelectionChange={(k) => {
                setLimit(Number(k) || 10);
                setPage(1);
              }}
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
              onChange={(nextPage) => {
                setPage(nextPage);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        </div>
      </div>

      {/* Application Verification DetailSheet */}
      <DetailSheet
        isOpen={Boolean(selectedApp)}
        onOpenChange={(open) => {
          if (!open) setSelectedApp(null);
        }}
        title={selectedApp?.name ?? "Application Review"}
        subtitle={
          selectedApp
            ? `${selectedApp.specialization} • ${selectedApp.licensingAuthority}: ${selectedApp.licenseId}`
            : undefined
        }
        className="md:w-[640px] md:max-w-[92vw]"
        footer={
          selectedApp && canWrite && selectedApp.status === "pending" ? (
            <>
              <Button
                type="button"
                variant="danger"
                size="small"
                leadingIcon={RiCloseCircleLine}
                onClick={() => {
                  setDeclineTarget(selectedApp);
                  setDeclineReason("");
                }}
              >
                Decline
              </Button>
              <Button
                type="button"
                variant="primary"
                size="small"
                leadingIcon={RiCheckDoubleLine}
                disabled={approvingId === selectedApp.id}
                onClick={() => void handleApprove(selectedApp)}
              >
                {approvingId === selectedApp.id
                  ? "Approving..."
                  : "Approve & Provision"}
              </Button>
            </>
          ) : undefined
        }
      >
        {selectedApp && (
          <div className="space-y-5">
            {/* Applicant Header */}
            <div className="flex items-center gap-4">
              <Avatar
                size="lg"
                src={selectedApp.image || undefined}
                initials={selectedApp.name.slice(0, 2).toUpperCase()}
                className="size-16 ring-2 ring-separator-border"
              />
              <div className="min-w-0 space-y-1">
                <h3 className="text-title-2-semibold text-text-primary">
                  {selectedApp.name}
                </h3>
                <p className="text-caption-1-regular text-text-secondary">
                  {selectedApp.email} • {selectedApp.phone}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <Chip color="purple" variant="caption">
                    {selectedApp.specialization}
                  </Chip>
                  <Chip
                    color={STATUS_CHIP[selectedApp.status].color}
                    variant="caption"
                  >
                    {STATUS_CHIP[selectedApp.status].label}
                  </Chip>
                </div>
              </div>
            </div>

            {/* Automated Pre-Checks */}
            <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-caption-1-semibold text-text-primary">
                  Automated Pre-Checks {detailLoading ? "(Refreshing...)" : ""}
                </span>
                <a
                  href="https://verify.bmdc.org.bd/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-caption-1-medium text-accent-500 hover:underline"
                >
                  <span>Verify on BMDC</span>
                  <RiExternalLinkLine className="size-3.5" />
                </a>
              </div>
              <div className="flex flex-wrap gap-2">
                <Chip
                  color={
                    selectedApp.verificationChecks.emailAvailable
                      ? "lime"
                      : "rose"
                  }
                  variant="caption"
                >
                  {selectedApp.verificationChecks.emailAvailable
                    ? "Email Unique"
                    : "Email Conflict"}
                </Chip>
                <Chip
                  color={
                    selectedApp.verificationChecks.licenseAvailable
                      ? "lime"
                      : "rose"
                  }
                  variant="caption"
                >
                  {selectedApp.verificationChecks.licenseAvailable
                    ? "License Unique"
                    : "License Conflict"}
                </Chip>
                <Chip
                  color={
                    selectedApp.verificationChecks.nidAvailable
                      ? "lime"
                      : "rose"
                  }
                  variant="caption"
                >
                  {selectedApp.verificationChecks.nidAvailable
                    ? "NID Unique"
                    : "NID Conflict"}
                </Chip>
                <Chip
                  color={
                    selectedApp.verificationChecks.licenseNotExpired
                      ? "lime"
                      : "rose"
                  }
                  variant="caption"
                >
                  {selectedApp.verificationChecks.licenseNotExpired
                    ? "License Valid"
                    : "License Expired"}
                </Chip>
              </div>
            </div>

            {/* Practice & KYC Metadata */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-separator-border bg-background-primary-default p-4 text-body-2-regular">
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  License Authority &amp; ID
                </p>
                <p className="font-medium text-text-primary font-mono">
                  {selectedApp.licensingAuthority} • {selectedApp.licenseId}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  License Validity
                </p>
                <p className="font-medium text-text-primary">
                  {selectedApp.licenseIssueDate} →{" "}
                  {selectedApp.licenseExpiryDate}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  National ID (NID)
                </p>
                <p className="font-medium text-text-primary font-mono">
                  {selectedApp.nationalIdNumber}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Hospital Affiliation
                </p>
                <p className="font-medium text-text-primary">
                  {selectedApp.hospitalAffiliation}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  Experience &amp; Fee
                </p>
                <p className="font-medium text-text-primary">
                  {selectedApp.experienceYears} yrs • ৳
                  {selectedApp.visitingFee.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-caption-1-regular text-text-tertiary">
                  District &amp; Languages
                </p>
                <p className="font-medium text-text-primary">
                  {selectedApp.district} ({selectedApp.languages})
                </p>
              </div>
              {selectedApp.bio && (
                <div className="col-span-2 pt-1 border-t border-separator-border/60">
                  <p className="text-caption-1-regular text-text-tertiary">
                    Clinical Bio
                  </p>
                  <p className="text-caption-1-regular text-text-secondary mt-0.5">
                    {selectedApp.bio}
                  </p>
                </div>
              )}
            </div>

            {/* Uploaded KYC & Credential Documents */}
            <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-2.5">
              <p className="text-caption-1-semibold text-text-primary">
                Uploaded KYC &amp; Credential Documents
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={selectedApp.licenseDocumentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-separator-border bg-background-secondary-default px-3.5 py-1.5 text-caption-1-medium text-accent-500 hover:border-accent-500/60"
                >
                  <RiFileTextLine className="size-4" />
                  <span>Medical License Certificate</span>
                  <RiExternalLinkLine className="size-3.5" />
                </a>
                <a
                  href={selectedApp.nidDocumentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-separator-border bg-background-secondary-default px-3.5 py-1.5 text-caption-1-medium text-accent-500 hover:border-accent-500/60"
                >
                  <RiFileTextLine className="size-4" />
                  <span>Government NID / Passport</span>
                  <RiExternalLinkLine className="size-3.5" />
                </a>
                {selectedApp.certificateDocumentUrls.map((url, idx) => (
                  <a
                    key={`${url}-${idx}`}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-separator-border bg-background-secondary-default px-3.5 py-1.5 text-caption-1-medium text-accent-500 hover:border-accent-500/60"
                  >
                    <RiFileTextLine className="size-4" />
                    <span>Degree Certificate #{idx + 1}</span>
                    <RiExternalLinkLine className="size-3.5" />
                  </a>
                ))}
              </div>
            </div>

            {/* Qualifications Timeline */}
            <QualificationsTimeline
              title="Degrees & Qualifications"
              emptyText="No degrees listed."
              items={selectedApp.degrees.map((d) => ({
                degree: d.degree,
                institution: d.institution,
                year: d.passedYear,
              }))}
            />

            {selectedApp.status !== "pending" && (
              <div className="rounded-2xl border border-separator-border bg-background-primary-default p-4 space-y-1 text-caption-1-regular">
                <p className="font-semibold text-text-primary">
                  Review Decision
                </p>
                <p className="text-text-secondary">
                  Reviewed by {selectedApp.reviewedByName || "Admin"} on{" "}
                  {selectedApp.reviewedAt
                    ? new Date(selectedApp.reviewedAt).toLocaleString()
                    : "—"}
                </p>
                {selectedApp.rejectionReason && (
                  <p className="text-text-error-primary">
                    Reason: {selectedApp.rejectionReason}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </DetailSheet>

      {/* Decline Application Modal */}
      <Modal
        isOpen={Boolean(declineTarget)}
        onOpenChange={(open) => {
          if (!open && !declining) setDeclineTarget(null);
        }}
        size="sm"
        isDismissable={!declining}
      >
        <form onSubmit={handleDeclineSubmit}>
          <ModalHeader
            title="Decline Doctor Application"
            description={`Provide a clear reason for declining ${declineTarget?.name ?? "this applicant"}. This feedback will be emailed to the applicant.`}
            className="border-b border-separator-border pb-3"
          />
          <ModalBody className="py-4">
            <textarea
              required
              minLength={5}
              rows={4}
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="e.g. BMDC registration document is blurry or license number could not be verified."
              className="w-full rounded-2xl border border-separator-border dark:border-neutral-700/80 bg-background-primary-default px-3.5 py-2.5 text-body-regular text-text-primary placeholder:text-text-tertiary focus:outline-none focus:ring-2 focus:ring-accent-500/40"
            />
          </ModalBody>
          <ModalFooter>
            <Button
              type="button"
              variant="secondary"
              size="medium"
              onClick={() => setDeclineTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="medium"
              disabled={declining}
            >
              {declining ? "Declining..." : "Decline & Notify"}
            </Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
