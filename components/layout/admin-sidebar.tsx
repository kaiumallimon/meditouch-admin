"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Clock,
  History,
  Home,
  LogOut,
  Settings,
  ShieldAlert,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

interface AdminSidebarProps {
  admin: {
    name: string;
    email: string;
    image?: string | null;
  };
  pendingEmergencies: number;
}

const OVERVIEW_ITEMS = [
  { title: "Home", href: "/", icon: Home },
  { title: "Emergency", href: "/emergency", icon: ShieldAlert, showBadge: true },
  { title: "Pending Orders", href: "/orders", icon: Clock },
  { title: "Order History", href: "/orders/history", icon: History },
];

const STAFF_ITEMS = [
  { title: "Register Doctor", href: "/doctors/new", icon: UserPlus },
  { title: "Doctors", href: "/doctors", icon: Stethoscope },
  {
    title: "Add Emergency Doctor",
    href: "/emergency-doctors/new",
    icon: Activity,
  },
  {
    title: "Emergency Doctors",
    href: "/emergency-doctors",
    icon: Stethoscope,
  },
  { title: "Add Nurse", href: "/nurses/new", icon: UserPlus },
  { title: "Nurses", href: "/nurses", icon: Users },
  { title: "Add Agent", href: "/agents/new", icon: UserPlus },
  { title: "Agents", href: "/agents", icon: UserCheck },
];

export function AdminSidebar({ admin, pendingEmergencies }: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();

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

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-3">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/images/meditouch-standalone-logo.svg"
            alt="MediTouch Logo"
            width={34}
            height={34}
            className="rounded-lg shrink-0"
          />
          <div className="flex flex-col overflow-hidden group-data-[collapsible=icon]:hidden">
            <span className="font-bold text-base tracking-tight text-primary">
              MediTouch
            </span>
            <span className="text-[11px] text-muted-foreground">
              Admin Console
            </span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Operations</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {OVERVIEW_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                    {item.showBadge && pendingEmergencies > 0 && (
                      <SidebarMenuBadge className="bg-destructive text-white rounded-full px-1.5">
                        {pendingEmergencies}
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Staff & Onboarding</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {STAFF_ITEMS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={item.title}
                      render={<Link href={item.href} />}
                    >
                      <item.icon />
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>System</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname === "/settings"}
                  tooltip="Settings"
                  render={<Link href="/settings" />}
                >
                  <Settings />
                  <span>Settings</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3">
        <div className="flex items-center gap-2.5 group-data-[collapsible=icon]:justify-center">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarImage src={admin.image || undefined} alt={admin.name} />
            <AvatarFallback className="bg-primary text-primary-foreground text-xs">
              {admin.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="text-sm font-medium truncate">{admin.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {admin.email}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            title="Sign out"
            className="shrink-0 text-muted-foreground hover:text-destructive group-data-[collapsible=icon]:hidden"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
