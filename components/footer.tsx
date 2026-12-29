"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

const emptySubscribe = () => () => {};

export function Footer() {
  const pathname = usePathname();
  const year = useSyncExternalStore(
    emptySubscribe,
    () => new Date().getFullYear(),
    () => 2026
  );

  // Strict Rule: Sales Portal screen fills 100vh without bottom copyright footer; all other pages show footer.
  if (
    pathname === "/sales-portal" ||
    pathname?.startsWith("/sales-portal/") ||
    pathname === "/pos" ||
    pathname?.startsWith("/pos/")
  ) {
    return null;
  }

  return (
    <footer className="mt-auto py-3 text-center text-xs text-slate-500 border-t border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm shrink-0 print:hidden">
      &copy; {year} ARAFAT POULTRY & FISHERIES | Software By:{" "}
      <a
        href="https://www.codenextit.com"
        target="_blank"
        rel="noreferrer"
        className="text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 font-bold hover:underline transition-colors"
      >
        CodeNext IT
      </a>
    </footer>
  );
}
