import { redirect } from "next/navigation";
import { getAdminServerSession } from "@/core/rbac/guard";
import { EmergenciesRepository } from "@/modules/emergencies/emergencies.repository";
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
    <div className="flex h-screen w-full gap-4 overflow-hidden bg-background-full p-4">
      <div className="hidden lg:block h-full">
        <AdminSidebar admin={admin} pendingEmergencies={pendingEmergencies} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-hidden">
        <AdminHeader admin={admin} pendingEmergencies={pendingEmergencies} />
        <main className="min-h-0 flex-1 overflow-y-auto pr-1 space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
