"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Shield } from "lucide-react";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { Footer } from "@/components/footer";
import {
  hasRoutePermission,
  getFirstAllowedRoute,
  type PermissionCheckUser,
} from "@/lib/roles";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [permUser, setPermUser] = useState<PermissionCheckUser | null>(null);
  const [permChecked, setPermChecked] = useState(false);

  useEffect(() => {
    let active = true;

    const syncLocalUser = () => {
      try {
        const stored = localStorage.getItem("user");
        if (stored) {
          const parsed = JSON.parse(stored);
          setPermUser({
            email: parsed.email || null,
            role: parsed.role || null,
            permissions:
              parsed.permissions && typeof parsed.permissions === "object"
                ? parsed.permissions
                : null,
          });
          setPermChecked(true);
        }
      } catch {}
    };

    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        const saved = localStorage.getItem("sidebar_collapsed");
        if (saved !== null) {
          setIsCollapsed(saved === "true");
        }
      } catch {
        // ignore
      }
      syncLocalUser();
    });

    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    fetch("/api/auth/me", {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json?.status === "success" && json.data) {
          setPermUser({
            email: json.data.email || null,
            role: json.data.role || null,
            permissions:
              json.data.permissions && typeof json.data.permissions === "object"
                ? json.data.permissions
                : null,
          });
        }
        setPermChecked(true);
      })
      .catch(() => {
        if (active) setPermChecked(true);
      });

    window.addEventListener("user-updated", syncLocalUser);
    window.addEventListener("storage", syncLocalUser);

    return () => {
      active = false;
      window.removeEventListener("user-updated", syncLocalUser);
      window.removeEventListener("storage", syncLocalUser);
    };
  }, []);

  const handleToggleSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen((prev) => !prev);
    } else {
      setIsCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem("sidebar_collapsed", String(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  };

  const pathname = usePathname();
  const isSalesPortal =
    pathname === "/sales-portal" ||
    pathname?.startsWith("/sales-portal/") ||
    pathname === "/pos" ||
    pathname?.startsWith("/pos/");

  const routeAllowed = !permChecked || !permUser || hasRoutePermission(permUser, pathname);
  const fallbackRoute = getFirstAllowedRoute(permUser);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0b0f19] transition-colors">
      {/* Sidebar: Expanded (195px) or Collapsed (70px) + Mobile Drawer */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => {
          setIsCollapsed((prev) => {
            const next = !prev;
            try {
              localStorage.setItem("sidebar_collapsed", String(next));
            } catch {
              // ignore
            }
            return next;
          });
        }}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          isCollapsed ? "lg:ml-[70px]" : "lg:ml-[195px]"
        }`}
      >
        {/* Sticky Topbar */}
        <Topbar onToggleSidebar={handleToggleSidebar} />

        {/* Page Content Viewport */}
        <main
          className={`flex-1 transition-all ${
            isSalesPortal
              ? "p-2.5 sm:p-3.5 lg:p-4"
              : "p-2.5 sm:p-4 md:p-6"
          }`}
        >
          {routeAllowed ? (
            children
          ) : (
            <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4 border border-rose-200 dark:border-rose-900 shadow-sm">
                <Shield className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-2">
                অননুমোদিত প্রবেশাধিকার (Access Restricted)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mb-6 leading-relaxed">
                এই মেনু বা পাতায় প্রবেশ করার অনুমতি আপনার অ্যাকাউন্টে দেওয়া হয়নি। অনুগ্রহ করে সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।
              </p>
              <Link
                href={fallbackRoute}
                className="h-[42px] px-6 rounded-xl bg-[#166534] hover:bg-[#14532d] text-white font-bold text-xs flex items-center gap-2 transition-colors shadow-xs"
              >
                <span>অনুমোদিত পাতায় ফিরে যান</span>
              </Link>
            </div>
          )}
        </main>

        {/* Global Footer */}
        <Footer />
      </div>
    </div>
  );
}
