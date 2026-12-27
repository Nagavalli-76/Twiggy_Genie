"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FastForward,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { OrderRecord, OrderStatus } from "@/lib/types";

const LIFECYCLE_STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: "PLACED", label: "Placed" },
  { key: "CONFIRMED", label: "Confirmed" },
  { key: "PREPARING", label: "Preparing" },
  { key: "READY", label: "Ready" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered" },
];

export default function OrderTrackingPage() {
  const params = useParams<{ id: string }>();
  const orderId = params?.id;
  const { token, authLoading, signOut } = useAuth();

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [simulatorAvailable, setSimulatorAvailable] = useState(true);

  const loadOrder = useCallback(async () => {
    if (!token || !orderId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.trackOrder(token, orderId);
      setOrder(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        signOut();
      } else {
        setError(
          err instanceof Error ? err.message : "Unable to load order tracking.",
        );
      }
    } finally {
      setLoading(false);
    }
  }, [token, orderId, signOut]);

  useEffect(() => {
    if (!authLoading) {
      void loadOrder();
    }
  }, [authLoading, loadOrder]);

  const handleCancel = async () => {
    if (!token || !order) return;
    setActionBusy(true);
    setError(null);
    try {
      const updated = await api.cancelOrder(token, order.id);
      setOrder(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not cancel this order.",
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleAdvance = async () => {
    if (!token || !order) return;
    setActionBusy(true);
    setError(null);
    try {
      const updated = await api.advanceOrder(token, order.id);
      setOrder(updated);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setSimulatorAvailable(false);
      } else {
        setError(
          err instanceof Error ? err.message : "Could not advance order.",
        );
      }
    } finally {
      setActionBusy(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-64 animate-pulse rounded-2xl border border-[#E6E8E2] bg-white" />
      </div>
    );
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <AuthGate
          title="Sign in to track this order"
          description="Order tracking is private to the authenticated session that placed the order."
        />
      </div>
    );
  }

  const canCancel =
    order?.status === "PLACED" || order?.status === "CONFIRMED";
  const canAdvance =
    simulatorAvailable &&
    order !== null &&
    order.status !== "DELIVERED" &&
    order.status !== "CANCELLED";

  const activeStepIndex = order
    ? LIFECYCLE_STEPS.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/orders"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#718078] hover:text-[#087F5B]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Orders
        </Link>
        <button
          type="button"
          onClick={() => void loadOrder()}
          className="inline-flex items-center gap-2 rounded-xl border border-[#E6E8E2] bg-white px-4 py-2 text-xs font-semibold text-[#173D32] hover:border-[#087F5B]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Status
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
      ) : null}

      {loading ? (
        <div className="mt-6 h-80 animate-pulse rounded-3xl border border-[#E6E8E2] bg-white" />
      ) : !order ? (
        <div className="mt-6 rounded-2xl border border-[#E6E8E2] bg-white p-8 text-center text-sm text-[#718078]">
          Order not found.
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Header & Status Banner */}
          <section className="rounded-3xl border border-[#E6E8E2] bg-white p-6 sm:p-8 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#718078]">
                  Order ID: {order.id}
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#173D32]">
                  {order.restaurant_name}
                </h1>
                {order.estimated_delivery_at &&
                order.status !== "CANCELLED" &&
                order.status !== "DELIVERED" ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#087F5B]">
                    <Clock className="h-4 w-4" />
                    Estimated delivery:{" "}
                    {new Date(order.estimated_delivery_at).toLocaleTimeString(
                      [],
                      {
                        hour: "2-digit",
                        minute: "2-digit",
                      },
                    )}
                  </p>
                ) : null}
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold ${
                  order.status === "CANCELLED"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : order.status === "DELIVERED"
                      ? "border-[#087F5B]/30 bg-[#E8F0E8] text-[#087F5B]"
                      : "border-[#F49B45]/40 bg-[#FEF5EC] text-[#B86314]"
                }`}
              >
                {order.status.replaceAll("_", " ")}
              </span>
            </div>

            {/* 6-step Lifecycle Tracker */}
            {order.status === "CANCELLED" ? (
              <div className="mt-6 flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <XCircle className="h-5 w-5 shrink-0" />
                <span>This order was cancelled.</span>
              </div>
            ) : (
              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-6">
                {LIFECYCLE_STEPS.map((step, index) => {
                  const completed = index <= activeStepIndex;
                  const current = index === activeStepIndex;
                  return (
                    <div
                      key={step.key}
                      className={`rounded-2xl border p-3 text-center transition-colors ${
                        current
                          ? "border-[#087F5B] bg-[#E8F0E8]"
                          : completed
                            ? "border-[#087F5B]/30 bg-[#F8F7F2]"
                            : "border-[#E6E8E2] bg-white opacity-60"
                      }`}
                    >
                      <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#087F5B] border border-[#E6E8E2]">
                        {completed ? (
                          <CheckCircle2 className="h-4 w-4 text-[#087F5B]" />
                        ) : (
                          <span className="text-xs font-semibold text-[#718078]">
                            {index + 1}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs font-semibold text-[#173D32]">
                        {step.label}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Action Buttons */}
            {canCancel || canAdvance ? (
              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#E6E8E2] pt-5">
                {canCancel ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleCancel()}
                    className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    {actionBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    Cancel Order
                  </button>
                ) : null}

                {canAdvance ? (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleAdvance()}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E6E8E2] bg-[#F8F7F2] px-4 py-2.5 text-xs font-semibold text-[#173D32] hover:border-[#087F5B] disabled:opacity-50"
                  >
                    <FastForward className="h-3.5 w-3.5 text-[#087F5B]" />
                    Simulate Next Status
                  </button>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Ordered Items & Status History */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-2xl border border-[#E6E8E2] bg-white p-6">
              <h2 className="text-base font-semibold text-[#173D32]">
                Ordered Items
              </h2>
              <div className="mt-4 divide-y divide-[#E6E8E2] text-sm">
                {order.items.map((item) => (
                  <div
                    key={item.dish_id}
                    className="flex items-center justify-between py-3"
                  >
                    <div>
                      <p className="font-medium text-[#173D32]">{item.name}</p>
                      <p className="text-xs text-[#718078]">
                        {item.quantity} × ₹{item.unit_price}
                      </p>
                    </div>
                    <span className="font-semibold text-[#173D32]">
                      ₹{item.line_total}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#E6E8E2] pt-3 text-base font-bold text-[#173D32]">
                <span>Total</span>
                <span>₹{order.total}</span>
              </div>
            </section>

            <section className="rounded-2xl border border-[#E6E8E2] bg-white p-6">
              <h2 className="text-base font-semibold text-[#173D32]">
                Status History
              </h2>
              <ol className="mt-4 space-y-3">
                {order.status_history.map((event, idx) => (
                  <li
                    key={`${event.status}-${idx}`}
                    className="flex items-start justify-between gap-4 rounded-xl bg-[#F8F7F2] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-[#173D32]">
                      {event.status.replaceAll("_", " ")}
                    </span>
                    <span className="text-[#718078]">
                      {new Date(event.occurred_at).toLocaleString([], {
                        dateStyle: "short",
                        timeStyle: "medium",
                      })}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
