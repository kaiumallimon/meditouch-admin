import { redirect } from "next/navigation";
import { getAdminServerSession } from "@/core/rbac/guard";
import { EmergenciesRepository } from "@/modules/emergencies/emergencies.repository";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { AdminHeader } from "@/components/layout/admin-header";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await getAdminServerSession();
  if (!admin) {
    redirect("/login");
  }

  let pendingEmergencies = 0;
  try {
    pendingEmergencies = await new EmergenciesRepository().countPending();
  } catch {
    pendingEmergencies = 0;
  }

  return (
    <SidebarProvider>
      <AdminSidebar admin={admin} pendingEmergencies={pendingEmergencies} />
      <SidebarInset>
        <AdminHeader adminName={admin.name} />
        <main className="flex-1 p-6 space-y-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
