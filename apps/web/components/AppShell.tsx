"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  ClipboardList,
  Compass,
  Home,
  Menu,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/restaurants", label: "Discover Restaurants", shortLabel: "Discover", icon: Compass },
  { href: "/genie", label: "AI Genie", shortLabel: "Genie", icon: Sparkles },
  { href: "/orders", label: "My Orders", shortLabel: "Orders", icon: ClipboardList },
  { href: "/cart", label: "Cart", icon: ShoppingBag },
  { href: "/profile", label: "Profile", icon: User },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { cart, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const cartCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F7F2] text-[#173D32]">
      <header className="sticky top-0 z-40 border-b border-[#E6E8E2] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#173D32]"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#087F5B] text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </span>
            <span>
              twiggy <span className="text-[#087F5B]">genie</span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#E8F0E8] text-[#087F5B]"
                      : "text-[#718078] hover:bg-[#F8F7F2] hover:text-[#173D32]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.href === "/cart" && cartCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F49B45] px-1.5 text-[11px] font-bold text-white">
                      {cartCount}
                    </span>
                  ) : null}
                  {item.href === "/profile" && user ? (
                    <span
                      className="h-2 w-2 rounded-full bg-[#087F5B]"
                      title="Signed in"
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {/* Tablet/Mobile Right Controls */}
          <div className="flex items-center gap-2 lg:hidden">
            <Link
              href="/cart"
              aria-label="Shopping cart"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E8E2] bg-white text-[#173D32] hover:border-[#087F5B]"
            >
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 ? (
                <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F49B45] px-1 text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E6E8E2] bg-white text-[#173D32] hover:border-[#087F5B]"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Dropdown Drawer */}
        {mobileMenuOpen ? (
          <div className="border-t border-[#E6E8E2] bg-white px-4 py-3 lg:hidden">
            <nav aria-label="Mobile navigation" className="grid gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? "bg-[#E8F0E8] text-[#087F5B]"
                        : "text-[#173D32] hover:bg-[#F8F7F2]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.href === "/cart" && cartCount > 0 ? (
                      <span className="rounded-full bg-[#F49B45] px-2 py-0.5 text-xs font-bold text-white">
                        {cartCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        ) : null}
      </header>

      <main className="flex-1 pb-20 lg:pb-0">{children}</main>

      <footer className="hidden border-t border-[#E6E8E2] bg-white lg:block">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row lg:px-8">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-[#173D32]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#087F5B] text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>twiggy genie</span>
            <span className="text-xs font-normal text-[#718078]">
              · Grounded in verified restaurant &amp; dish data
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#718078]">
            <Link href="/restaurants" className="hover:text-[#087F5B]">
              Discover
            </Link>
            <Link href="/genie" className="hover:text-[#087F5B]">
              AI Genie
            </Link>
            <Link href="/orders" className="hover:text-[#087F5B]">
              My Orders
            </Link>
            <Link href="/profile" className="hover:text-[#087F5B]">
              Profile
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#E6E8E2] bg-white/95 backdrop-blur-md lg:hidden"
      >
        {[
          { href: "/", label: "Home", icon: Home },
          { href: "/restaurants", label: "Discover", icon: Compass },
          { href: "/genie", label: "Genie", icon: Sparkles },
          { href: "/orders", label: "Orders", icon: ClipboardList },
          { href: "/profile", label: "Profile", icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                active ? "text-[#087F5B]" : "text-[#718078]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
