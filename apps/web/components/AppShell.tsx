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
  { href: "/restaurants", label: "Restaurants", icon: Compass },
  { href: "/genie", label: "Genie", icon: Sparkles },
  { href: "/cart", label: "Cart", icon: ShoppingBag },
  { href: "/orders", label: "Orders", icon: ClipboardList },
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
    <div className="flex min-h-screen flex-col bg-[#151515] text-white">
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#151515]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="group flex items-center gap-3 tracking-tight text-white"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F07832]/35 bg-[#242424] text-[#F07832] shadow-sm transition-colors group-hover:bg-[#F07832] group-hover:text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="flex flex-col">
              <span className="font-serif-luxury text-lg font-semibold leading-none tracking-wide text-white">
                Twiggy <span className="text-[#F07832]">Genie</span>
              </span>
              <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#E8D8BD]/75">
                Culinary Concierge
              </span>
            </div>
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
                  className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                    active
                      ? "bg-[#242424] text-[#F07832] ring-1 ring-[#F07832]/30"
                      : "text-[#B8B8B8] hover:bg-[#1E1E1E] hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.href === "/cart" && cartCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F07832] px-1.5 text-[11px] font-semibold text-white">
                      {cartCount}
                    </span>
                  ) : null}
                  {item.href === "/profile" && user ? (
                    <span
                      className="h-2 w-2 rounded-full bg-[#E8D8BD]"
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
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1E1E1E] text-white transition-colors hover:border-[#F07832]/50"
            >
              <ShoppingBag className="h-5 w-5" />
              {cartCount > 0 ? (
                <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F07832] px-1 text-[11px] font-semibold text-white">
                  {cartCount}
                </span>
              ) : null}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1E1E1E] text-white transition-colors hover:border-[#F07832]/50"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Dropdown Drawer */}
        {mobileMenuOpen ? (
          <div className="border-t border-white/[0.08] bg-[#1E1E1E] px-4 py-3 lg:hidden">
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
                        ? "bg-[#242424] text-[#F07832]"
                        : "text-[#B8B8B8] hover:bg-[#242424] hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {item.href === "/cart" && cartCount > 0 ? (
                      <span className="rounded-full bg-[#F07832] px-2 py-0.5 text-xs font-semibold text-white">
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

      <footer className="hidden border-t border-white/[0.08] bg-[#1E1E1E] lg:block">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row lg:px-8">
          <div className="flex items-center gap-3 text-sm font-medium text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#F07832]/30 bg-[#242424] text-[#F07832]">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="font-serif-luxury text-base font-semibold">
              Twiggy <span className="text-[#F07832]">Genie</span>
            </span>
            <span className="text-xs text-[#B8B8B8]">
              · Grounded in verified restaurant &amp; dish data
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#B8B8B8]">
            <Link href="/restaurants" className="transition-colors hover:text-[#E8D8BD]">
              Restaurants
            </Link>
            <Link href="/genie" className="transition-colors hover:text-[#E8D8BD]">
              Genie
            </Link>
            <Link href="/cart" className="transition-colors hover:text-[#E8D8BD]">
              Cart
            </Link>
            <Link href="/orders" className="transition-colors hover:text-[#E8D8BD]">
              Orders
            </Link>
            <Link href="/profile" className="transition-colors hover:text-[#E8D8BD]">
              Profile
            </Link>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/[0.08] bg-[#151515]/95 backdrop-blur-xl lg:hidden"
      >
        {[
          { href: "/", label: "Home", icon: Home },
          { href: "/restaurants", label: "Restaurants", icon: Compass },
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
                active ? "text-[#F07832]" : "text-[#B8B8B8]"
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
