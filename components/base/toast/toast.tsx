"use client";

import { Toaster } from "sonner";

export { toast } from "sonner";

export function AppToaster() {
  return (
    <Toaster
      position="bottom-right"
      theme="system"
      richColors
      closeButton
      expand={false}
      visibleToasts={4}
      duration={4000}
    />
  );
}
