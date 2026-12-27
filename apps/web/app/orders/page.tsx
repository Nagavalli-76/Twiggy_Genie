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
      return "bg-[#E8F0E8] text-[#087F5B] border-[#087F5B]/20";
    case "CANCELLED":
      return "bg-red-50 text-red-700 border-red-200";
    case "OUT_FOR_DELIVERY":
    case "READY":
      return "bg-[#FEF5EC] text-[#B86314] border-[#F49B45]/30";
    default:
      return "bg-[#F8F7F2] text-[#173D32] border-[#E6E8E2]";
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
        <div className="h-64 animate-pulse rounded-2xl border border-[#E6E8E2] bg-white" />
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
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
            Order History
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#173D32]">
            My Orders
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E6E8E2] bg-white px-4 py-2 text-xs font-semibold text-[#173D32] hover:border-[#087F5B]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : loading ? (
        <div className="mt-6 space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-2xl border border-[#E6E8E2] bg-white"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-[#E6E8E2] bg-white p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F0E8] text-[#087F5B]">
            <ClipboardList className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-[#173D32]">
            No orders placed yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#718078]">
            Once you review and confirm a quote from your cart, your order will
            appear here with live lifecycle tracking.
          </p>
          <Link
            href="/restaurants"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#066649]"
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
              className="group block rounded-2xl border border-[#E6E8E2] bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#087F5B]/40"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-semibold text-[#173D32] group-hover:text-[#087F5B]">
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
                  <p className="mt-1 font-mono text-xs text-[#718078]">
                    Order #{order.id}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-lg font-bold text-[#173D32]">
                    ₹{order.total}
                  </p>
                  <p className="text-xs text-[#718078]">
                    {order.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E8E2] pt-3 text-xs text-[#718078]">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[#087F5B]" />
                  Placed{" "}
                  {new Date(order.created_at).toLocaleString([], {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#087F5B]">
                  Track Order
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
