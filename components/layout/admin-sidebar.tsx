"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
import {
  RiHeartPulseLine,
  RiAlarmWarningLine,
  RiCapsuleLine,
  RiFileList3Line,
  RiGroupLine,
  RiHistoryLine,
  RiHomeLine,
  RiLogoutBoxRLine,
  RiNurseLine,
  RiSettings4Line,
  RiShieldCheckLine,
  RiShieldUserLine,
  RiStethoscopeLine,
  RiTimeLine,
  RiUserAddLine,
  RiUserFollowLine,
} from "@remixicon/react";
import { ADMIN_PERMISSIONS, type AdminPermission } from "@/core/rbac/permissions";
import type { AdminRole } from "@/core/rbac/roles";
import { SettingsModal } from "@/components/admin/settings-modal";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { BrandWordmark } from "@/components/layout/brand-wordmark";
import { Avatar } from "@/components/base/avatar/avatar";
import { Counter } from "@/components/base/badges/counter";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Divider } from "@/components/base/divider/divider";
import { SearchField } from "@/components/base/search-field/search-field";
import { toast } from "@/components/base/toast/toast";
import { cx } from "@/utils/cx";

type IconComponent = ComponentType<{
  className?: string;
  "aria-hidden"?: boolean | "true" | "false";
}>;

interface NavItemConfig {
  label: string;
  href: string;
  icon: IconComponent;
  badge?: number;
}

interface AdminSidebarProps {
  admin: {
    userId?: string;
    name: string;
    email: string;
    image?: string | null;
    adminRole?: AdminRole;
    permissions?: AdminPermission[];
  };
  pendingEmergencies: number;
  onNavigate?: () => void;
}

export function AdminSidebar({
  admin,
  pendingEmergencies,
  onNavigate,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const normalizedQuery = query.trim().toLowerCase();
  const filterItems = (items: NavItemConfig[]) =>
    normalizedQuery
      ? items.filter((item) =>
          item.label.toLowerCase().includes(normalizedQuery)
        )
      : items;

  const perms = new Set(admin.permissions ?? []);
  const can = (p: AdminPermission) => perms.size === 0 || perms.has(p);

  const overviewItems: NavItemConfig[] = [
    { label: "Home", href: "/", icon: RiHomeLine },
    ...(can(ADMIN_PERMISSIONS.EMERGENCIES_READ)
      ? [
          {
            label: "Emergency",
            href: "/emergency",
            icon: RiAlarmWarningLine,
            badge: pendingEmergencies > 0 ? pendingEmergencies : undefined,
          },
        ]
      : []),
    ...(can(ADMIN_PERMISSIONS.ORDERS_READ)
      ? [
          { label: "Pending Orders", href: "/orders", icon: RiTimeLine },
          {
            label: "Order History",
            href: "/orders/history",
            icon: RiFileList3Line,
          },
        ]
      : []),
    ...(can(ADMIN_PERMISSIONS.MEDICINES_READ)
      ? [{ label: "Medicines", href: "/medicines", icon: RiCapsuleLine }]
      : []),
  ];

  const staffItems: NavItemConfig[] = [
    ...(can(ADMIN_PERMISSIONS.DOCTORS_READ)
      ? [
          { label: "Doctors", href: "/doctors", icon: RiStethoscopeLine },
          {
            label: "Doctor Requests",
            href: "/doctors/requests",
            icon: RiShieldCheckLine,
          },
        ]
      : []),
    ...(can(ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_WRITE)
      ? [
          {
            label: "Add Emergency Doctor",
            href: "/emergency-doctors/new",
            icon: RiHeartPulseLine,
          },
        ]
      : []),
    ...(can(ADMIN_PERMISSIONS.EMERGENCY_DOCTORS_READ)
      ? [
          {
            label: "Emergency Doctors",
            href: "/emergency-doctors",
            icon: RiStethoscopeLine,
          },
        ]
      : []),
    ...(can(ADMIN_PERMISSIONS.NURSES_READ)
      ? [{ label: "Nurses", href: "/nurses", icon: RiNurseLine }]
      : []),
    ...(can(ADMIN_PERMISSIONS.AGENTS_WRITE)
      ? [{ label: "Add Agent", href: "/agents/new", icon: RiUserAddLine }]
      : []),
    ...(can(ADMIN_PERMISSIONS.AGENTS_READ)
      ? [{ label: "Agents", href: "/agents", icon: RiUserFollowLine }]
      : []),
  ];

  const accessItems: NavItemConfig[] = [
    ...(can(ADMIN_PERMISSIONS.ADMINS_READ)
      ? [
          {
            label: "Admins & RBAC",
            href: "/admins",
            icon: RiShieldUserLine,
          },
          {
            label: "Audit Logs",
            href: "/audit",
            icon: RiHistoryLine,
          },
        ]
      : []),
    ...(can(ADMIN_PERMISSIONS.USERS_READ)
      ? [{ label: "Users", href: "/users", icon: RiGroupLine }]
      : []),
  ];

  async function handleLogout() {
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      toast.success("Signed out");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Failed to sign out");
    }
  }

  function renderNavRow(item: NavItemConfig) {
    const isSelected = pathname === item.href;
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        className={cx(
          "flex w-full items-center justify-between overflow-hidden rounded-full px-3 py-2 transition-colors duration-200",
          isSelected
            ? "bg-accent-500/15 text-accent-500 font-semibold"
            : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary"
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={cx(
              "size-5 shrink-0",
              isSelected ? "text-accent-500" : "text-foreground-icon-secondary"
            )}
            aria-hidden
          />
          <span className="text-body-medium truncate">{item.label}</span>
        </span>
        {item.badge !== undefined && (
          <Counter color={isSelected ? "primary" : "neutral"}>
            {item.badge}
          </Counter>
        )}
      </Link>
    );
  }

  const filteredOverview = filterItems(overviewItems);
  const filteredStaff = filterItems(staffItems);
  const filteredAccess = filterItems(accessItems);
  const showSettings =
    !normalizedQuery || "settings".includes(normalizedQuery);
  const hasAnyResults =
    filteredOverview.length > 0 ||
    filteredStaff.length > 0 ||
    filteredAccess.length > 0 ||
    showSettings;

  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col justify-between overflow-hidden rounded-3xl border border-separator-border bg-background-secondary-default p-3 shadow-sm">
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex items-center px-1">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/images/meditouch-standalone-logo.svg"
              alt="MediTouch Logo"
              width={32}
              height={32}
              className="shrink-0"
            />
            <div className="flex flex-col">
              <BrandWordmark className="text-title-2-regular leading-tight" />
              <span className="text-caption-1-regular text-text-tertiary">
                Admin Console
              </span>
            </div>
          </Link>
        </div>

        <SearchField
          aria-label="Search navigation"
          placeholder="Search menu..."
          value={query}
          onChange={setQuery}
          size="small"
          shape="pill"
        />

        <div className="relative min-h-0 flex-1">
          <div className="slim-scrollbar flex h-full flex-col gap-3 overflow-y-auto pr-1 pt-2 pb-10">
            {!hasAnyResults ? (
              <p className="px-2 py-4 text-center text-body-regular text-text-tertiary">
                No matching pages
              </p>
            ) : (
              <>
                {filteredOverview.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <span className="px-2 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                      Operations
                    </span>
                    {filteredOverview.map(renderNavRow)}
                  </div>
                )}

                {filteredStaff.length > 0 && (
                  <>
                    {filteredOverview.length > 0 && <Divider />}
                    <div className="flex flex-col gap-1">
                      <span className="px-2 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                        Staff &amp; Onboarding
                      </span>
                      {filteredStaff.map(renderNavRow)}
                    </div>
                  </>
                )}

                {filteredAccess.length > 0 && (
                  <>
                    {(filteredOverview.length > 0 || filteredStaff.length > 0) && (
                      <Divider />
                    )}
                    <div className="flex flex-col gap-1">
                      <span className="px-2 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                        Access Control
                      </span>
                      {filteredAccess.map(renderNavRow)}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-3 bg-linear-to-b from-background-secondary-default/90 to-transparent"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-background-secondary-default via-background-secondary-default/80 to-transparent"
          />
        </div>
      </div>

      <div className="relative flex w-full shrink-0 flex-col gap-2.5 pt-2">
        <ThemeToggle appearance="sidebar-segmented" />

        {showSettings && (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className={cx(
              "flex w-full items-center gap-2.5 rounded-full px-3 py-2 transition-colors cursor-pointer",
              settingsOpen
                ? "bg-accent-500/15 text-accent-500 font-semibold"
                : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary"
            )}
          >
            <RiSettings4Line className="size-5 shrink-0" aria-hidden />
            <span className="text-body-medium">Settings</span>
          </button>
        )}

        <div className="flex items-center gap-2.5 rounded-2xl border border-separator-border bg-background-tertiary-default p-2">
          <Avatar
            size="sm"
            src={admin.image || undefined}
            initials={admin.name.slice(0, 2).toUpperCase()}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-body-medium text-text-primary">
              {admin.name}
            </p>
            <p className="truncate text-caption-1-regular text-text-tertiary">
              {admin.email}
            </p>
          </div>
          <IconButton
            icon={RiLogoutBoxRLine}
            size="small"
            aria-label="Sign out"
            onClick={handleLogout}
          />
        </div>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onOpenChange={setSettingsOpen}
        admin={admin}
      />
    </aside>
  );
}
