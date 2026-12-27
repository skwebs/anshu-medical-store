"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Send,
  Settings,
  LogOut,
  Menu,
  X,
  Plus,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { useAuthUser, useShopSettings } from "@/hooks/use-ledger";
import { apiFetch } from "@/lib/api-client";
import { cn, getInitials } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/ledger", label: "Credit Ledger", icon: BookOpen },
  { href: "/statements", label: "Statements", icon: Send },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface AppShellProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  onQuickCreditSale?: () => void;
}

export function AppShell({
  children,
  title,
  subtitle,
  actions,
  onQuickCreditSale,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: authData } = useAuthUser();
  const { data: settingsData } = useShopSettings();

  const shopName = settingsData?.settings?.shopName || "Anshu Medical Store";
  const user = authData?.user;

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleLogout() {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
      queryClient.clear();
      toast.success("Signed out safely");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out");
    }
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-line bg-surface z-30">
        <div className="flex h-16 items-center px-5 border-b border-line">
          <Link href="/" className="min-w-0 flex-1">
            <BrandMark subtitle={shopName !== "Anshu Medical Store" ? shopName : "Credit & Khata Ledger"} />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5 overflow-y-auto">
          <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-widest text-ink-muted">
            Store Menu
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  active
                    ? "bg-brand-soft text-brand font-semibold"
                    : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                )}
              >
                <Icon
                  className={cn(
                    "h-[18px] w-[18px] shrink-0",
                    active ? "text-brand" : "text-ink-muted"
                  )}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line p-3 space-y-2">
          <div className="flex items-center gap-3 rounded-xl bg-canvas px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/15 text-xs font-bold text-brand">
              {user ? getInitials(user.name) : "AM"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-ink">
                {user?.name ?? "Store Owner"}
              </div>
              <div className="truncate text-[11px] text-ink-muted">
                {user?.email ?? "Authenticated"}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink-secondary hover:bg-due-soft hover:text-due transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ink/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-surface shadow-2xl">
            <div className="flex h-16 items-center justify-between px-4 border-b border-line">
              <BrandMark />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-2 text-ink-muted hover:bg-surface-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-colors",
                      active
                        ? "bg-brand-soft text-brand font-semibold"
                        : "text-ink-secondary hover:bg-surface-muted"
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-line p-3 space-y-2">
              <div className="px-2 py-1 text-xs">
                <div className="font-semibold text-ink">{user?.name ?? "Store Owner"}</div>
                <div className="text-ink-muted truncate">{user?.email ?? ""}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-due hover:bg-due-soft"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="lg:hidden rounded-lg p-2 -ml-1 text-ink-secondary hover:bg-surface-muted shrink-0"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-base sm:text-xl font-bold tracking-tight text-ink leading-tight">
                  {title}
                </h1>
                {subtitle && (
                  <p className="hidden sm:block truncate text-xs text-ink-muted mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">{actions}</div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Floating Quick Action + Bottom Nav */}
      {onQuickCreditSale && (
        <button
          type="button"
          onClick={onQuickCreditSale}
          aria-label="Quick Credit Sale"
          className="no-print lg:hidden fixed bottom-20 right-4 z-30 flex h-13 w-13 items-center justify-center rounded-full bg-brand text-white shadow-lg shadow-brand/30 active:scale-95 transition-transform"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md">
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors",
                  active ? "text-brand" : "text-ink-muted"
                )}
              >
                <Icon className="h-5 w-5" />
                {item.label === "Credit Ledger" ? "Ledger" : item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
