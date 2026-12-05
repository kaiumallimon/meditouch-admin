"use client";

import Link from "next/link";
import { useEffect, useState, type ComponentType } from "react";
import {
  RiCloseLine,
  RiDatabase2Line,
  RiHistoryLine,
  RiKey2Line,
  RiLogoutBoxRLine,
  RiNotification3Line,
  RiPaletteLine,
  RiSettings4Line,
  RiShieldCheckLine,
  RiTruckLine,
  RiUser3Line,
} from "@remixicon/react";
import {
  ADMIN_ROLE_LABELS,
  type AdminPermission,
} from "@/core/rbac/permissions";
import type { AdminRole } from "@/core/rbac/roles";
import type { UserSessionEntity } from "@/modules/users/users.types";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Input } from "@/components/base/input/input";
import { Select, SelectItem } from "@/components/base/select/select";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { Switch } from "@/components/base/switch/switch";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";

type SettingsTab =
  | "general"
  | "charges"
  | "profile"
  | "sessions"
  | "appearance"
  | "security"
  | "notifications"
  | "storage";

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

interface NavEntry {
  id: SettingsTab;
  label: string;
  icon: IconComponent;
}

const ACCOUNT_ITEMS: NavEntry[] = [
  { id: "profile", label: "Profile", icon: RiUser3Line },
  { id: "sessions", label: "Sessions", icon: RiKey2Line },
  { id: "appearance", label: "Appearance", icon: RiPaletteLine },
];

const PLATFORM_ITEMS: NavEntry[] = [
  { id: "general", label: "General", icon: RiSettings4Line },
  { id: "charges", label: "Delivery & Charges", icon: RiTruckLine },
  { id: "security", label: "Security & Audit", icon: RiShieldCheckLine },
  { id: "notifications", label: "Notifications", icon: RiNotification3Line },
  { id: "storage", label: "Storage & Email", icon: RiDatabase2Line },
];

export interface SettingsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  admin: {
    userId?: string;
    name: string;
    email: string;
    image?: string | null;
    adminRole?: AdminRole;
    permissions?: AdminPermission[];
  };
}

export function SettingsModal({
  isOpen,
  onOpenChange,
  admin,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");
  const [sessions, setSessions] = useState<UserSessionEntity[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Local UI preferences persisted in localStorage
  const [defaultPageSize, setDefaultPageSize] = useState("10");
  const [compactTables, setCompactTables] = useState(false);
  const [notifyEmergencies, setNotifyEmergencies] = useState(true);
  const [notifyDoctors, setNotifyDoctors] = useState(true);
  const [notifySecurityDenials, setNotifySecurityDenials] = useState(true);

  // Delivery & extra charges (persisted in MongoDB)
  const [loadingCharges, setLoadingCharges] = useState(false);
  const [savingCharges, setSavingCharges] = useState(false);
  const [deliveryInsideDhaka, setDeliveryInsideDhaka] = useState("60");
  const [deliveryOutsideDhaka, setDeliveryOutsideDhaka] = useState("120");
  const [expressDeliveryEnabled, setExpressDeliveryEnabled] = useState(true);
  const [expressDeliveryFee, setExpressDeliveryFee] = useState("150");
  const [vatPercentage, setVatPercentage] = useState("0");
  const [extraChargeLabel, setExtraChargeLabel] = useState("");
  const [extraChargeAmount, setExtraChargeAmount] = useState("0");

  useEffect(() => {
    if (!isOpen || activeTab !== "charges") return;
    let active = true;
    setLoadingCharges(true);
    fetch("/api/v1/admin/settings/charges")
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json?.success || !json?.data) return;
        const d = json.data;
        setDeliveryInsideDhaka(String(d.deliveryInsideDhaka ?? 60));
        setDeliveryOutsideDhaka(String(d.deliveryOutsideDhaka ?? 120));
        setExpressDeliveryEnabled(Boolean(d.expressDeliveryEnabled ?? true));
        setExpressDeliveryFee(String(d.expressDeliveryFee ?? 150));
        setVatPercentage(String(d.vatPercentage ?? 0));
        setExtraChargeLabel(String(d.extraChargeLabel ?? ""));
        setExtraChargeAmount(String(d.extraChargeAmount ?? 0));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingCharges(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, activeTab]);

  async function handleSaveCharges() {
    setSavingCharges(true);
    try {
      const res = await fetch("/api/v1/admin/settings/charges", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryInsideDhaka: Number(deliveryInsideDhaka) || 0,
          deliveryOutsideDhaka: Number(deliveryOutsideDhaka) || 0,
          expressDeliveryEnabled,
          expressDeliveryFee: Number(expressDeliveryFee) || 0,
          vatPercentage: Number(vatPercentage) || 0,
          extraChargeLabel: extraChargeLabel.trim(),
          extraChargeAmount: Number(extraChargeAmount) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        toast.error(json?.error?.message ?? "Failed to update charges");
        return;
      }
      toast.success("Delivery & extra charges saved");
    } catch {
      toast.error("Failed to save charges");
    } finally {
      setSavingCharges(false);
    }
  }

  useEffect(() => {
    try {
      const savedSize = localStorage.getItem("meditouch:pageSize");
      if (savedSize) setDefaultPageSize(savedSize);
      setCompactTables(localStorage.getItem("meditouch:compactTables") === "1");
      setNotifyEmergencies(
        localStorage.getItem("meditouch:notifyEmergencies") !== "0"
      );
      setNotifyDoctors(localStorage.getItem("meditouch:notifyDoctors") !== "0");
      setNotifySecurityDenials(
        localStorage.getItem("meditouch:notifySecurityDenials") !== "0"
      );
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    if (!isOpen || activeTab !== "sessions" || !admin.userId) return;
    let cancelled = false;
    setLoadingSessions(true);
    fetch(`/api/v1/admin/users/${admin.userId}/sessions`)
      .then((r) => r.json())
      .then((json: { success: boolean; data?: UserSessionEntity[] }) => {
        if (!cancelled && json.success && json.data) {
          setSessions(json.data);
        }
      })
      .catch(() => {
        if (!cancelled) toast.error("Failed to load active sessions");
      })
      .finally(() => {
        if (!cancelled) setLoadingSessions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTab, admin.userId]);

  async function handleRevokeSession(sessionId?: string) {
    if (!admin.userId) return;
    setRevokingId(sessionId ?? "__all__");
    try {
      const url = sessionId
        ? `/api/v1/admin/users/${admin.userId}/sessions?sessionId=${encodeURIComponent(sessionId)}`
        : `/api/v1/admin/users/${admin.userId}/sessions`;
      const res = await fetch(url, { method: "DELETE" });
      const json = (await res.json()) as {
        success: boolean;
        data?: { revokedCount: number };
      };
      if (!res.ok || !json.success) {
        throw new Error("Failed to revoke session");
      }
      if (sessionId) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        toast.success("Session revoked");
      } else {
        setSessions([]);
        toast.success("All sessions revoked");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Revoke failed");
    } finally {
      setRevokingId(null);
    }
  }

  function updatePref(key: string, val: string) {
    try {
      localStorage.setItem(key, val);
    } catch {
      // Ignore storage access errors
    }
  }

  if (!isOpen) return null;

  const allItems = [...ACCOUNT_ITEMS, ...PLATFORM_ITEMS];
  const currentTitle =
    allItems.find((i) => i.id === activeTab)?.label ?? "Settings";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 bg-black/55 backdrop-blur-xs"
        aria-hidden
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Platform Settings"
        className="relative z-10 flex h-[620px] max-h-[88dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-3xl border border-separator-border bg-background-secondary-default shadow-2xl sm:flex-row"
      >
        {/* Left Settings Sidebar */}
        <aside className="slim-scrollbar flex shrink-0 flex-row gap-2 overflow-x-auto border-b border-separator-border bg-background-tertiary-default/60 p-3 sm:w-[220px] sm:flex-col sm:overflow-y-auto sm:border-r sm:border-b-0">
          <div className="hidden sm:block px-2 pt-1 pb-1">
            <span className="text-caption-1-semibold text-text-tertiary">
              Account
            </span>
          </div>
          <div className="flex flex-row gap-1 sm:flex-col">
            {ACCOUNT_ITEMS.map((item) => {
              const Icon = item.icon;
              const selected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cx(
                    "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-body-medium whitespace-nowrap transition-colors cursor-pointer",
                    selected
                      ? "bg-background-secondary-default text-text-primary shadow-xs"
                      : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary"
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:block px-2 pt-2 pb-1">
            <span className="text-caption-1-semibold text-text-tertiary">
              Platform
            </span>
          </div>
          <div className="flex flex-row gap-1 sm:flex-col">
            {PLATFORM_ITEMS.map((item) => {
              const Icon = item.icon;
              const selected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cx(
                    "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-body-medium whitespace-nowrap transition-colors cursor-pointer",
                    selected
                      ? "bg-background-secondary-default text-text-primary shadow-xs"
                      : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary"
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Content Pane */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <h2 className="font-[family-name:var(--font-bricolage)] text-title-1-semibold text-text-primary">
              {currentTitle}
            </h2>
            <IconButton
              icon={RiCloseLine}
              size="small"
              aria-label="Close settings"
              onClick={() => onOpenChange(false)}
            />
          </div>

          <div className="slim-scrollbar flex-1 overflow-y-auto px-6 pb-6 space-y-5">
            {activeTab === "general" && (
              <>
                <div className="relative overflow-hidden rounded-2xl border border-separator-border bg-background-tertiary-default p-5">
                  <div className="space-y-1.5">
                    <Chip color="purple" variant="subtle">
                      MediTouch Platform
                    </Chip>
                    <p className="font-[family-name:var(--font-bricolage)] text-title-2-semibold text-text-primary pt-1">
                      Healthcare Operations Console
                    </p>
                    <p className="text-body-regular text-text-secondary">
                      Next.js 16 • Better Auth RBAC • Indexed MongoDB •
                      Cloudflare R2
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-separator-border bg-background-tertiary-default divide-y divide-separator-border">
                  <div className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <p className="text-body-medium text-text-primary">
                        Default Table Page Size
                      </p>
                      <p className="text-caption-1-regular text-text-tertiary">
                        Preferred number of rows shown per page across tables
                      </p>
                    </div>
                    <Select
                      aria-label="Default page size"
                      selectedKey={defaultPageSize}
                      onSelectionChange={(k) => {
                        const val = String(k) || "10";
                        setDefaultPageSize(val);
                        updatePref("meditouch:pageSize", val);
                        toast.success("Default page size saved");
                      }}
                      size="sm"
                      triggerClassName="rounded-xl px-3 min-w-[110px] justify-between"
                    >
                      <SelectItem id="10">10 rows</SelectItem>
                      <SelectItem id="25">25 rows</SelectItem>
                      <SelectItem id="50">50 rows</SelectItem>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <p className="text-body-medium text-text-primary">
                        Remember Me Session Policy
                      </p>
                      <p className="text-caption-1-regular text-text-tertiary">
                        Persistent cookies enabled (30-day rolling expiration)
                      </p>
                    </div>
                    <Chip color="lime" variant="bold">
                      Active
                    </Chip>
                  </div>
                </div>
              </>
            )}

            {activeTab === "profile" && (
              <>
                <div className="flex items-center gap-4 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
                  <Avatar
                    size="lg"
                    src={admin.image || undefined}
                    initials={admin.name.slice(0, 2).toUpperCase()}
                    className="size-16 text-title-2-semibold ring-1 ring-separator-border"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-title-2-semibold text-text-primary">
                      {admin.name}
                    </p>
                    <p className="truncate text-body-regular text-text-secondary">
                      {admin.email}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <Chip color="purple" variant="bold">
                        {admin.adminRole
                          ? ADMIN_ROLE_LABELS[admin.adminRole]
                          : "Administrator"}
                      </Chip>
                      <Chip color="lime" variant="subtle">
                        web_admin
                      </Chip>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-separator-border bg-background-tertiary-default p-4 space-y-3">
                  <p className="text-body-medium font-semibold text-text-primary">
                    Granted RBAC Permissions
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(admin.permissions ?? []).length > 0 ? (
                      admin.permissions!.map((perm) => (
                        <Chip key={perm} color="neutral" variant="caption">
                          {perm}
                        </Chip>
                      ))
                    ) : (
                      <span className="text-caption-1-regular text-text-tertiary">
                        Full administrative access
                      </span>
                    )}
                  </div>
                </div>
              </>
            )}

            {activeTab === "sessions" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-body-regular text-text-secondary">
                    Active Better Auth sessions for your administrator account.
                  </p>
                  {sessions.length > 0 && (
                    <Button
                      type="button"
                      variant="danger"
                      size="xs"
                      leadingIcon={RiLogoutBoxRLine}
                      disabled={revokingId !== null}
                      onClick={() => handleRevokeSession()}
                      className="rounded-full px-3 shrink-0"
                    >
                      {revokingId === "__all__" ? "Revoking..." : "Revoke All"}
                    </Button>
                  )}
                </div>

                {loadingSessions ? (
                  <div className="space-y-2">
                    <Skeleton shape="rect" className="h-16 w-full rounded-2xl" />
                    <Skeleton shape="rect" className="h-16 w-full rounded-2xl" />
                  </div>
                ) : sessions.length === 0 ? (
                  <div className="rounded-2xl border border-separator-border bg-background-tertiary-default p-6 text-center text-body-regular text-text-tertiary">
                    No active sessions found.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sessions.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-3.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-caption-1-semibold text-text-primary">
                              {s.tokenPreview}
                            </span>
                            {s.ipAddress && (
                              <Chip color="neutral" variant="caption">
                                {s.ipAddress}
                              </Chip>
                            )}
                          </div>
                          <p className="truncate text-caption-1-regular text-text-tertiary">
                            {s.userAgent || "Unknown client"}
                          </p>
                          <p className="text-caption-2-regular text-text-tertiary">
                            Created {new Date(s.createdAt).toLocaleString()} •
                            Expires {new Date(s.expiresAt).toLocaleDateString()}
                          </p>
                        </div>

                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          disabled={revokingId !== null}
                          onClick={() => handleRevokeSession(s.id)}
                          className="rounded-full px-3 shrink-0"
                        >
                          {revokingId === s.id ? "Revoking..." : "Revoke"}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "appearance" && (
              <div className="rounded-2xl border border-separator-border bg-background-tertiary-default divide-y divide-separator-border">
                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-body-medium text-text-primary">
                      Color Theme
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Switch between Light and Dark BoardUI appearance
                    </p>
                  </div>
                  <ThemeToggle appearance="segmented" size="small" />
                </div>

                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-body-medium text-text-primary">
                      Compact Table Density
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Prefer tighter vertical padding in data tables
                    </p>
                  </div>
                  <Switch
                    aria-label="Compact table density"
                    isSelected={compactTables}
                    onChange={(val) => {
                      setCompactTables(val);
                      updatePref("meditouch:compactTables", val ? "1" : "0");
                    }}
                  />
                </div>
              </div>
            )}

            {activeTab === "security" && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-separator-border bg-background-tertiary-default divide-y divide-separator-border">
                  <div className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <p className="text-body-medium text-text-primary">
                        System Audit Logging
                      </p>
                      <p className="text-caption-1-regular text-text-tertiary">
                        All /api/v1/* requests logged with 90-day TTL retention
                      </p>
                    </div>
                    <Chip color="lime" variant="bold">
                      Enabled
                    </Chip>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <p className="text-body-medium text-text-primary">
                        PII Privacy Masking
                      </p>
                      <p className="text-caption-1-regular text-text-tertiary">
                        Emails, client IPs, tokens, and passwords are redacted in
                        audit logs
                      </p>
                    </div>
                    <Chip color="lime" variant="bold">
                      Enforced
                    </Chip>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <p className="text-body-medium text-text-primary">
                        Suspended Account Guard
                      </p>
                      <p className="text-caption-1-regular text-text-tertiary">
                        Immediately revokes active sessions and blocks panel
                        login
                      </p>
                    </div>
                    <Chip color="lime" variant="bold">
                      Active
                    </Chip>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Link
                    href="/audit"
                    onClick={() => onOpenChange(false)}
                    className="inline-flex items-center gap-2 rounded-full border border-border-button-default bg-background-secondary-default px-4 py-2 text-body-medium text-text-primary hover:bg-background-secondary-hover transition-colors"
                  >
                    <RiHistoryLine className="size-4" />
                    <span>Open System Audit Logs</span>
                  </Link>
                </div>
              </div>
            )}

            {activeTab === "notifications" && (
              <div className="rounded-2xl border border-separator-border bg-background-tertiary-default divide-y divide-separator-border">
                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-body-medium text-text-primary">
                      Critical Emergency Alerts
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Highlight incoming emergency requests in sidebar badge
                    </p>
                  </div>
                  <Switch
                    aria-label="Critical emergency alerts"
                    isSelected={notifyEmergencies}
                    onChange={(val) => {
                      setNotifyEmergencies(val);
                      updatePref(
                        "meditouch:notifyEmergencies",
                        val ? "1" : "0"
                      );
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-body-medium text-text-primary">
                      Doctor Onboarding Confirmations
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Show toast confirmation when credentials email is sent
                    </p>
                  </div>
                  <Switch
                    aria-label="Doctor onboarding confirmations"
                    isSelected={notifyDoctors}
                    onChange={(val) => {
                      setNotifyDoctors(val);
                      updatePref("meditouch:notifyDoctors", val ? "1" : "0");
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-body-medium text-text-primary">
                      Security &amp; RBAC Denials
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Log 401/403 access denials into System Audit Logs
                    </p>
                  </div>
                  <Switch
                    aria-label="Security & RBAC denials"
                    isSelected={notifySecurityDenials}
                    onChange={(val) => {
                      setNotifySecurityDenials(val);
                      updatePref(
                        "meditouch:notifySecurityDenials",
                        val ? "1" : "0"
                      );
                    }}
                  />
                </div>
              </div>
            )}

            {activeTab === "charges" && (
              <div className="space-y-4">
                {loadingCharges ? (
                  <div className="space-y-3 rounded-2xl border border-separator-border bg-background-tertiary-default p-4">
                    <Skeleton className="h-10 w-full rounded-xl" />
                    <Skeleton className="h-10 w-full rounded-xl" />
                    <Skeleton className="h-10 w-full rounded-xl" />
                  </div>
                ) : (
                  <>
                    <div className="rounded-2xl border border-separator-border bg-background-tertiary-default divide-y divide-separator-border">
                      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-caption-1-semibold text-text-primary">
                            Inside Dhaka City (৳)
                          </label>
                          <Input
                            type="number"
                            fieldClassName="!bg-white ring-1 ring-black/10 dark:!bg-neutral-950/75 dark:ring-white/15"
                            value={deliveryInsideDhaka}
                            onChange={(val) => setDeliveryInsideDhaka(val)}
                            placeholder="60"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-caption-1-semibold text-text-primary">
                            Outside Dhaka City (৳)
                          </label>
                          <Input
                            type="number"
                            fieldClassName="!bg-white ring-1 ring-black/10 dark:!bg-neutral-950/75 dark:ring-white/15"
                            value={deliveryOutsideDhaka}
                            onChange={(val) => setDeliveryOutsideDhaka(val)}
                            placeholder="120"
                          />
                        </div>
                      </div>

                      <div className="space-y-3 p-4">
                        <div className="flex items-center justify-between gap-4">
                          <div>
                            <p className="text-body-medium text-text-primary">
                              Express Delivery (24 Hours)
                            </p>
                            <p className="text-caption-1-regular text-text-tertiary">
                              Inside Dhaka City delivery within 24 hours (selectable at checkout)
                            </p>
                          </div>
                          <Switch
                            aria-label="Enable Express Delivery"
                            isSelected={expressDeliveryEnabled}
                            onChange={setExpressDeliveryEnabled}
                          />
                        </div>
                        {expressDeliveryEnabled && (
                          <div>
                            <label className="mb-1.5 block text-caption-1-semibold text-text-primary">
                              Express Delivery Charge (৳)
                            </label>
                            <Input
                              type="number"
                              fieldClassName="!bg-white ring-1 ring-black/10 dark:!bg-neutral-950/75 dark:ring-white/15"
                              value={expressDeliveryFee}
                              onChange={(val) => setExpressDeliveryFee(val)}
                              placeholder="150"
                            />
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
                        <div>
                          <label className="mb-1.5 block text-caption-1-semibold text-text-primary">
                            VAT (%)
                          </label>
                          <Input
                            type="number"
                            fieldClassName="!bg-white ring-1 ring-black/10 dark:!bg-neutral-950/75 dark:ring-white/15"
                            value={vatPercentage}
                            onChange={(val) => setVatPercentage(val)}
                            placeholder="0"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-caption-1-semibold text-text-primary">
                            Extra Charge Label
                          </label>
                          <Input
                            fieldClassName="!bg-white ring-1 ring-black/10 dark:!bg-neutral-950/75 dark:ring-white/15"
                            value={extraChargeLabel}
                            onChange={(val) => setExtraChargeLabel(val)}
                            placeholder="e.g. Packaging Fee"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-caption-1-semibold text-text-primary">
                            Extra Charge (৳)
                          </label>
                          <Input
                            type="number"
                            fieldClassName="!bg-white ring-1 ring-black/10 dark:!bg-neutral-950/75 dark:ring-white/15"
                            value={extraChargeAmount}
                            onChange={(val) => setExtraChargeAmount(val)}
                            placeholder="0"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Button
                        color="primary"
                        disabled={savingCharges}
                        onClick={handleSaveCharges}
                      >
                        {savingCharges
                          ? "Saving..."
                          : "Save Delivery & Charges"}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === "storage" && (
              <div className="rounded-2xl border border-separator-border bg-background-tertiary-default divide-y divide-separator-border">
                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-body-medium text-text-primary">
                      Cloudflare R2 Object Storage
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Profile avatars &amp; staff media CDN bucket
                    </p>
                  </div>
                  <Chip color="lime" variant="bold">
                    Connected
                  </Chip>
                </div>

                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-body-medium text-text-primary">
                      MongoDB Performance Indexes
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Indexed queries across doctors, user, session, orders, and
                      audit_logs
                    </p>
                  </div>
                  <Chip color="lime" variant="bold">
                    Indexed
                  </Chip>
                </div>

                <div className="flex items-center justify-between gap-4 p-4">
                  <div>
                    <p className="text-body-medium text-text-primary">
                      Transactional Mailer
                    </p>
                    <p className="text-caption-1-regular text-text-tertiary">
                      Automated doctor onboarding &amp; password reset emails
                    </p>
                  </div>
                  <Chip color="purple" variant="subtle">
                    Configured
                  </Chip>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
