"use client";

import { useState } from "react";
import { RiMenuLine } from "@remixicon/react";
import { ThemeToggle } from "@/components/application/theme/theme-toggle";
import { Chip } from "@/components/base/badges/chip";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Modal, ModalBody } from "@/components/base/modal/modal";
import { AdminSidebar } from "@/components/layout/admin-sidebar";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export function AdminHeader({
  admin,
  pendingEmergencies,
}: {
  admin: { name: string; email: string; image?: string | null };
  pendingEmergencies: number;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between rounded-2xl border border-separator-border bg-background-secondary-default px-4">
        <div className="flex items-center gap-3">
          <div className="lg:hidden">
            <IconButton
              icon={RiMenuLine}
              size="small"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            />
          </div>
          <span className="text-body-regular text-text-secondary">
            {getGreeting()},{" "}
            <span className="text-body-medium text-text-primary font-semibold">
              {admin.name}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Chip color="purple" variant="subtle" className="hidden sm:inline-flex">
            Admin RBAC
          </Chip>
          <ThemeToggle appearance="segmented" size="small" />
        </div>
      </header>

      <Modal
        isOpen={mobileOpen}
        onOpenChange={setMobileOpen}
        size="sm"
        isDismissable
      >
        <ModalBody className="p-2">
          <AdminSidebar
            admin={admin}
            pendingEmergencies={pendingEmergencies}
            mobile
            onNavigate={() => setMobileOpen(false)}
          />
        </ModalBody>
      </Modal>
    </>
  );
}
