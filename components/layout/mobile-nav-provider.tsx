"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { RiCloseLine } from "@remixicon/react";
import type { AdminPermission } from "@/core/rbac/permissions";
import type { AdminRole } from "@/core/rbac/roles";
import { IconButton } from "@/components/base/buttons/icon-button";
import { AdminSidebar } from "@/components/layout/admin-sidebar";
import { cx } from "@/utils/cx";

interface MobileNavContextValue {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

const MobileNavContext = createContext<MobileNavContextValue | null>(null);

export function useMobileNav(): MobileNavContextValue | null {
  return useContext(MobileNavContext);
}

interface MobileNavProviderProps {
  admin: {
    userId?: string;
    name: string;
    email: string;
    image?: string | null;
    adminRole?: AdminRole;
    permissions?: AdminPermission[];
  };
  pendingEmergencies: number;
  children: ReactNode;
}

/**
 * Provides mobile drawer state to PageHeader and renders a left slide-over
 * sheet containing the exact AdminSidebar on screens below `lg`.
 */
export function MobileNavProvider({
  admin,
  pendingEmergencies,
  children,
}: MobileNavProviderProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setIsOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  return (
    <MobileNavContext.Provider
      value={{
        isOpen,
        open: () => setIsOpen(true),
        close: () => setIsOpen(false),
      }}
    >
      {children}

      {/* Mobile Sidebar Sheet (< lg) */}
      <div
        className={cx(
          "fixed inset-0 z-50 lg:hidden transition-opacity duration-200",
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        )}
        aria-hidden={!isOpen}
      >
        {/* Backdrop */}
        <div
          onClick={() => setIsOpen(false)}
          className="absolute inset-0 bg-black/50 backdrop-blur-xs"
        />

        {/* Left Sheet matching desktop sidebar */}
        <div
          role="dialog"
          aria-modal={isOpen}
          aria-label="Mobile navigation"
          className={cx(
            "relative z-10 flex h-full w-fit max-w-[calc(100vw-1rem)] p-3 transition-transform duration-200 ease-out",
            isOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          <AdminSidebar
            admin={admin}
            pendingEmergencies={pendingEmergencies}
            onNavigate={() => setIsOpen(false)}
          />
          <div className="ml-2 pt-2">
            <IconButton
              icon={RiCloseLine}
              size="small"
              aria-label="Close navigation"
              onClick={() => setIsOpen(false)}
              className="bg-background-secondary-default/90 border border-separator-border shadow-sm"
            />
          </div>
        </div>
      </div>
    </MobileNavContext.Provider>
  );
}
