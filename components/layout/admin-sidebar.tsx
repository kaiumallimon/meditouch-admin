"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
import {
  RiHeartPulseLine,
  RiAlarmWarningLine,
  RiFileList3Line,
  RiGroupLine,
  RiHomeLine,
  RiLogoutBoxRLine,
  RiNurseLine,
  RiSearchLine,
  RiSettings4Line,
  RiShieldUserLine,
  RiSideBarFill,
  RiStethoscopeLine,
  RiTimeLine,
  RiUserAddLine,
  RiUserFollowLine,
} from "@remixicon/react";
import { ADMIN_PERMISSIONS, type AdminPermission } from "@/core/rbac/permissions";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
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
    name: string;
    email: string;
    image?: string | null;
    permissions?: AdminPermission[];
  };
  pendingEmergencies: number;
  mobile?: boolean;
  onNavigate?: () => void;
}

export function AdminSidebar({
  admin,
  pendingEmergencies,
  mobile = false,
  onNavigate,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsedState, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const collapsed = mobile ? false : collapsedState;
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
  ];

  const staffItems: NavItemConfig[] = [
    ...(can(ADMIN_PERMISSIONS.DOCTORS_WRITE)
      ? [{ label: "Register Doctor", href: "/doctors/new", icon: RiUserAddLine }]
      : []),
    ...(can(ADMIN_PERMISSIONS.DOCTORS_READ)
      ? [{ label: "Doctors", href: "/doctors", icon: RiStethoscopeLine }]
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
    ...(can(ADMIN_PERMISSIONS.NURSES_WRITE)
      ? [{ label: "Add Nurse", href: "/nurses/new", icon: RiUserAddLine }]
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
        title={collapsed ? item.label : undefined}
        className={cx(
          "flex items-center justify-between overflow-hidden rounded-full px-3 py-2 transition-[width,background-color] duration-200",
          collapsed ? "w-9 justify-center px-0" : "w-full",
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
          {!collapsed && (
            <span className="text-body-medium truncate">{item.label}</span>
          )}
        </span>
        {!collapsed && item.badge !== undefined && (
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
    <aside
      className={cx(
        "flex h-full shrink-0 flex-col justify-between overflow-hidden rounded-3xl border border-separator-border bg-background-secondary-default p-3 shadow-sm transition-[width] duration-300 ease-in-out",
        collapsed ? "w-[60px]" : "w-[260px]"
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div
          className={cx(
            "flex items-center",
            collapsed ? "justify-center" : "justify-between px-1"
          )}
        >
          {!collapsed && (
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/images/meditouch-standalone-logo.svg"
                alt="MediTouch Logo"
                width={32}
                height={32}
                className="shrink-0"
              />
              <div className="flex flex-col">
                <span className="text-title-2-semibold text-text-primary leading-tight">
                  MediTouch
                </span>
                <span className="text-caption-1-regular text-text-tertiary">
                  Admin Console
                </span>
              </div>
            </Link>
          )}
          {!mobile && (
            <IconButton
              icon={RiSideBarFill}
              size="small"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((c) => !c)}
            />
          )}
        </div>

        {collapsed ? (
          <button
            type="button"
            aria-label="Expand sidebar to search"
            title="Search navigation"
            onClick={() => setCollapsed(false)}
            className="flex size-9 items-center justify-center rounded-full bg-background-tertiary-default text-foreground-icon-secondary hover:bg-background-tertiary-hover transition-colors"
          >
            <RiSearchLine className="size-4" aria-hidden />
          </button>
        ) : (
          <SearchField
            aria-label="Search navigation"
            placeholder="Search menu..."
            value={query}
            onChange={setQuery}
            size="small"
            shape="pill"
          />
        )}

        <div className="slim-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
          {!hasAnyResults && !collapsed ? (
            <p className="px-2 py-4 text-center text-body-regular text-text-tertiary">
              No matching pages
            </p>
          ) : (
            <>
              {filteredOverview.length > 0 && (
                <div className="flex flex-col gap-1">
                  {!collapsed && (
                    <span className="px-2 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                      Operations
                    </span>
                  )}
                  {filteredOverview.map(renderNavRow)}
                </div>
              )}

              {filteredStaff.length > 0 && (
                <>
                  {filteredOverview.length > 0 && <Divider />}
                  <div className="flex flex-col gap-1">
                    {!collapsed && (
                      <span className="px-2 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                        Staff &amp; Onboarding
                      </span>
                    )}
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
                    {!collapsed && (
                      <span className="px-2 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                        Access Control
                      </span>
                    )}
                    {filteredAccess.map(renderNavRow)}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-col gap-2.5 pt-3">
        {collapsed ? (
          <ThemeToggle collapsed />
        ) : (
          <ThemeToggle appearance="sidebar-segmented" />
        )}

        {showSettings && (
          <Link
            href="/settings"
            onClick={onNavigate}
            title={collapsed ? "Settings" : undefined}
            className={cx(
              "flex items-center gap-2.5 rounded-full px-3 py-2 transition-colors",
              collapsed ? "w-9 justify-center px-0" : "w-full",
              pathname === "/settings"
                ? "bg-accent-500/15 text-accent-500 font-semibold"
                : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary"
            )}
          >
            <RiSettings4Line className="size-5 shrink-0" aria-hidden />
            {!collapsed && <span className="text-body-medium">Settings</span>}
          </Link>
        )}

        <div
          className={cx(
            "flex items-center gap-2.5 rounded-2xl border border-separator-border bg-background-tertiary-default p-2",
            collapsed && "justify-center p-1.5"
          )}
        >
          <Avatar
            size="sm"
            src={admin.image || undefined}
            initials={admin.name.slice(0, 2).toUpperCase()}
          />
          {!collapsed && (
            <>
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
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
