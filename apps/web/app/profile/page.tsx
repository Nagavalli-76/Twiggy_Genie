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
        <div className="h-64 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]" />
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
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-white/[0.08] bg-[#242424] p-6 sm:p-8 shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F07832]/30 bg-[#1E1E1E] text-[#F07832]">
              <User className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E8D8BD]">
                Culinary Profile
              </p>
              <h1 className="font-serif-luxury mt-0.5 text-2xl font-semibold tracking-tight text-white">
                Authenticated Profile
              </h1>
              <p className="mt-0.5 font-mono text-xs text-[#B8B8B8]">
                Session ID: {user.id}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#1E1E1E] px-4 py-2 text-xs font-semibold text-[#B8B8B8] transition-colors hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E1E] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]">
              City
            </p>
            <p className="mt-1.5 text-base font-semibold text-white">
              {user.profile.city || "Not set"}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E1E] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]">
              Diet
            </p>
            <p className="mt-1.5 text-base font-semibold capitalize text-white">
              {user.profile.diet || "All"}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E1E] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]">
              Allergens Excluded
            </p>
            <p className="mt-1.5 text-sm font-semibold text-white">
              {user.profile.allergens && user.profile.allergens.length > 0
                ? user.profile.allergens.join(", ")
                : "None"}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-[#E8D8BD]/20 bg-[#1E1E1E] p-4 text-xs text-[#B8B8B8]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F07832]" />
          <span>
            Verified via <code className="text-[#E8D8BD]">GET /api/eval/me</code> using your HS256 Bearer
            token. Signing out clears the token from your browser.
          </span>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/restaurants"
            className="rounded-xl bg-[#F07832] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D96522]"
          >
            Discover Restaurants
          </Link>
          <Link
            href="/orders"
            className="rounded-xl border border-white/10 bg-[#1E1E1E] px-5 py-2.5 text-sm font-semibold text-[#E8D8BD] transition-colors hover:border-[#F07832] hover:text-white"
          >
            My Orders
          </Link>
        </div>
      </div>
    </div>
  );
}
