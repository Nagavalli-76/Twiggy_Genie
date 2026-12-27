"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  ClipboardList,
  Clock,
  RefreshCw,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { OrderRecord, OrderStatus } from "@/lib/types";

function statusBadgeStyle(status: OrderStatus): string {
  switch (status) {
    case "DELIVERED":
      return "border-emerald-500/30 bg-emerald-500/15 text-emerald-300";
    case "CANCELLED":
      return "border-red-500/30 bg-red-500/15 text-red-300";
    case "OUT_FOR_DELIVERY":
    case "READY":
      return "border-[#F07832]/40 bg-[#F07832]/15 text-[#F07832]";
    default:
      return "border-[#E8D8BD]/30 bg-[#1E1E1E] text-[#E8D8BD]";
  }
}

export default function OrdersPage() {
  const { token, authLoading, signOut } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.listOrders(token);
      setOrders(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        signOut();
      } else {
        setError(
          err instanceof Error ? err.message : "Unable to load your orders.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [token, signOut]);

  useEffect(() => {
    if (!authLoading) {
      void loadOrders();
    }
  }, [authLoading, loadOrders]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-64 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]" />
      </div>
    );
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <AuthGate
          title="Sign in to view your orders"
          description="Track active deliveries, inspect status history, and manage eligible cancellations."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F07832]">
            Order History
          </p>
          <h1 className="font-serif-luxury mt-1.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            My Orders
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#242424] px-4 py-2 text-xs font-semibold text-[#E8D8BD] transition-colors hover:border-[#F07832] hover:text-white"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      ) : loading ? (
        <div className="mt-6 space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-white/[0.08] bg-[#242424] p-12 text-center shadow-[0_14px_40px_rgba(0,0,0,0.35)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F07832]/30 bg-[#1E1E1E] text-[#F07832]">
            <ClipboardList className="h-7 w-7" />
          </div>
          <h2 className="font-serif-luxury mt-4 text-2xl font-semibold text-white">
            No orders placed yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#B8B8B8]">
            Once you review and confirm a quote from your cart, your order will
            appear here with live lifecycle tracking.
          </p>
          <Link
            href="/restaurants"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#F07832] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D96522]"
          >
            Discover Restaurants
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="group block rounded-2xl border border-white/[0.08] bg-[#242424] p-5 shadow-[0_8px_24px_rgba(0,0,0,0.3)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#F07832]/45"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif-luxury text-lg font-semibold text-white transition-colors group-hover:text-[#E8D8BD]">
                      {order.restaurant_name}
                    </h2>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeStyle(
                        order.status,
                      )}`}
                    >
                      {order.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-[#B8B8B8]">
                    Order #{order.id}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-lg font-bold text-white">
                    ₹{order.total}
                  </p>
                  <p className="text-xs text-[#B8B8B8]">
                    {order.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-3 text-xs text-[#B8B8B8]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#F07832]" />
                  Placed{" "}
                  {new Date(order.created_at).toLocaleString([], {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#F07832]">
                  Track Order
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
