"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ComponentType } from "react";
import {
  RiHeartPulseLine,
  RiAlarmWarningLine,
  RiFileList3Line,
  RiHomeLine,
  RiLogoutBoxRLine,
  RiNurseLine,
  RiSettings4Line,
  RiSideBarFill,
  RiStethoscopeLine,
  RiTimeLine,
  RiUserAddLine,
  RiUserFollowLine,
} from "@remixicon/react";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Avatar } from "@/components/base/avatar/avatar";
import { Counter } from "@/components/base/badges/counter";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Divider } from "@/components/base/divider/divider";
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
  const collapsed = mobile ? false : collapsedState;

  const overviewItems: NavItemConfig[] = [
    { label: "Home", href: "/", icon: RiHomeLine },
    {
      label: "Emergency",
      href: "/emergency",
      icon: RiAlarmWarningLine,
      badge: pendingEmergencies > 0 ? pendingEmergencies : undefined,
    },
    { label: "Pending Orders", href: "/orders", icon: RiTimeLine },
    { label: "Order History", href: "/orders/history", icon: RiFileList3Line },
  ];

  const staffItems: NavItemConfig[] = [
    { label: "Register Doctor", href: "/doctors/new", icon: RiUserAddLine },
    { label: "Doctors", href: "/doctors", icon: RiStethoscopeLine },
    {
      label: "Add Emergency Doctor",
      href: "/emergency-doctors/new",
      icon: RiHeartPulseLine,
    },
    {
      label: "Emergency Doctors",
      href: "/emergency-doctors",
      icon: RiStethoscopeLine,
    },
    { label: "Add Nurse", href: "/nurses/new", icon: RiUserAddLine },
    { label: "Nurses", href: "/nurses", icon: RiNurseLine },
    { label: "Add Agent", href: "/agents/new", icon: RiUserAddLine },
    { label: "Agents", href: "/agents", icon: RiUserFollowLine },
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
          "flex items-center justify-between overflow-hidden rounded-2lg p-2 transition-[width,background-color] duration-200",
          collapsed ? "w-9" : "w-full",
          isSelected
            ? "bg-accent-600 text-white shadow-sm"
            : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary"
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            className={cx(
              "size-5 shrink-0",
              isSelected ? "text-white" : "text-foreground-icon-secondary"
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

  return (
    <aside
      className={cx(
        "flex h-full shrink-0 flex-col justify-between overflow-hidden rounded-3xl border border-separator-border bg-background-secondary-default p-3 shadow-sm transition-[width] duration-300 ease-in-out",
        collapsed ? "w-[60px]" : "w-[260px]"
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4">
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

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
          <div className="flex flex-col gap-1">
            {!collapsed && (
              <span className="px-2 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                Operations
              </span>
            )}
            {overviewItems.map(renderNavRow)}
          </div>

          <Divider />

          <div className="flex flex-col gap-1">
            {!collapsed && (
              <span className="px-2 text-caption-1-semibold uppercase tracking-wider text-text-tertiary">
                Staff &amp; Onboarding
              </span>
            )}
            {staffItems.map(renderNavRow)}
          </div>
        </div>
      </div>

      <div className="flex w-full shrink-0 flex-col gap-2.5 pt-3">
        {collapsed ? (
          <ThemeToggle collapsed />
        ) : (
          <ThemeToggle appearance="sidebar-segmented" />
        )}

        <Link
          href="/settings"
          onClick={onNavigate}
          title={collapsed ? "Settings" : undefined}
          className={cx(
            "flex items-center gap-2.5 rounded-2lg p-2 transition-colors",
            collapsed ? "w-9 justify-center" : "w-full",
            pathname === "/settings"
              ? "bg-accent-600 text-white"
              : "text-text-secondary hover:bg-background-secondary-hover hover:text-text-primary"
          )}
        >
          <RiSettings4Line className="size-5 shrink-0" aria-hidden />
          {!collapsed && <span className="text-body-medium">Settings</span>}
        </Link>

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
