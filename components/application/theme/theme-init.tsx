"use client";

import { useEffect } from "react";

export function ThemeInit() {
  useEffect(() => {
    try {
      const theme = localStorage.getItem("boardui:theme");
      if (theme === "dark") {
        document.documentElement.classList.add("dark");
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  return null;
}
