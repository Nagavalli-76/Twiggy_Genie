"use client";

import Link from "next/link";
import { LogOut, ShieldCheck, User } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { useAuth } from "@/lib/auth-context";

export default function ProfilePage() {
  const { token, user, authLoading, signOut } = useAuth();

  if (authLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-64 animate-pulse rounded-2xl border border-[#E6E8E2] bg-white" />
      </div>
    );
  }

  if (!token || !user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <AuthGate
          title="Sign in to your Twiggy Genie profile"
          description="Set your preferred city, dietary preference, and allergen exclusions to receive a signed 24-hour Bearer token from /api/eval/token."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-[#E6E8E2] bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F0E8] text-[#087F5B]">
              <User className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#173D32]">
                Authenticated Profile
              </h1>
              <p className="font-mono text-xs text-[#718078]">
                Session ID: {user.id}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E6E8E2] bg-[#F8F7F2] px-4 py-2 text-xs font-semibold text-[#173D32] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#E6E8E2] bg-[#F8F7F2] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#718078]">
              City
            </p>
            <p className="mt-1 text-base font-semibold text-[#173D32]">
              {user.profile.city || "Not set"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E6E8E2] bg-[#F8F7F2] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#718078]">
              Diet
            </p>
            <p className="mt-1 text-base font-semibold capitalize text-[#173D32]">
              {user.profile.diet || "All"}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E6E8E2] bg-[#F8F7F2] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#718078]">
              Allergens Excluded
            </p>
            <p className="mt-1 text-sm font-semibold text-[#173D32]">
              {user.profile.allergens && user.profile.allergens.length > 0
                ? user.profile.allergens.join(", ")
                : "None"}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-[#087F5B]/20 bg-[#E8F0E8]/60 p-4 text-xs text-[#173D32]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#087F5B]" />
          <span>
            Verified via <code>GET /api/eval/me</code> using your HS256 Bearer
            token. Signing out clears the token from your browser.
          </span>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/restaurants"
            className="rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#066649]"
          >
            Discover Restaurants
          </Link>
          <Link
            href="/orders"
            className="rounded-xl border border-[#E6E8E2] bg-white px-5 py-2.5 text-sm font-semibold text-[#173D32] hover:border-[#087F5B]"
          >
            My Orders
          </Link>
        </div>
      </div>
    </div>
  );
}
