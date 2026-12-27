"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { OrderPreviewResponse } from "@/lib/types";

export default function CartPage() {
  const router = useRouter();
  const {
    token,
    authLoading,
    cart,
    cartLoading,
    cartError,
    setCart,
    refreshCart,
    clearCartError,
  } = useAuth();

  const [mutatingDishId, setMutatingDishId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [preview, setPreview] = useState<OrderPreviewResponse | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmedChecked, setConfirmedChecked] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  const handleQuantityChange = async (dishId: string, nextQty: number) => {
    if (!token) return;
    setActionError(null);
    clearCartError();
    setPreview(null);
    setConfirmedChecked(false);
    setMutatingDishId(dishId);
    try {
      const updated =
        nextQty <= 0
          ? await api.removeCartItem(token, dishId)
          : await api.updateCartItem(token, dishId, Math.min(50, nextQty));
      setCart(updated);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update cart item.",
      );
    } finally {
      setMutatingDishId(null);
    }
  };

  const handleRemove = async (dishId: string) => {
    if (!token) return;
    setActionError(null);
    clearCartError();
    setPreview(null);
    setConfirmedChecked(false);
    setMutatingDishId(dishId);
    try {
      const updated = await api.removeCartItem(token, dishId);
      setCart(updated);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not remove item.",
      );
    } finally {
      setMutatingDishId(null);
    }
  };

  const handleCreatePreview = async () => {
    if (!token) return;
    setActionError(null);
    setPreviewLoading(true);
    setConfirmedChecked(false);
    try {
      const quote = await api.createOrderPreview(token);
      setPreview(quote);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Unable to create order quote. Please try again.",
      );
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmAndPlaceOrder = async () => {
    if (!token || !preview || !confirmedChecked) return;
    setActionError(null);
    setPlacingOrder(true);
    try {
      await api.confirmOrderPreview(token, preview.preview_id);
      const idempotencyKey =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const order = await api.placeOrder(token, {
        preview_id: preview.preview_id,
        idempotency_key: idempotencyKey,
      });
      await refreshCart();
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "Order placement failed. Please generate a fresh quote.",
      );
    } finally {
      setPlacingOrder(false);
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
          title="Sign in to view your shopping cart"
          description="Cart items are persisted per authenticated session. Start a session to add dishes and review checkout quotes."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
            Your Order Bag
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#173D32]">
            Shopping Cart
          </h1>
        </div>
        {cart.restaurant_id ? (
          <Link
            href={`/restaurants/${cart.restaurant_id}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#087F5B] hover:underline"
          >
            Add more from {cart.restaurant_name}
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : null}
      </div>

      {actionError || cartError ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{actionError ?? cartError}</span>
        </div>
      ) : null}

      {cartLoading && cart.items.length === 0 ? (
        <div className="mt-6 h-64 animate-pulse rounded-2xl border border-[#E6E8E2] bg-white" />
      ) : cart.items.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-[#E6E8E2] bg-white p-12 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F0E8] text-[#087F5B]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-[#173D32]">
            Your cart is empty
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#718078]">
            Explore our verified restaurants or ask Genie for dish
            recommendations to start building your meal.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-2 rounded-xl bg-[#087F5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#066649]"
            >
              Browse Restaurants
            </Link>
            <Link
              href="/genie"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E6E8E2] bg-white px-5 py-2.5 text-sm font-semibold text-[#173D32] hover:border-[#087F5B]"
            >
              Ask AI Genie
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Cart Items Column */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between rounded-2xl border border-[#E6E8E2] bg-white px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F0E8] text-[#087F5B]">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#718078]">
                    Ordering from
                  </p>
                  <p className="text-base font-semibold text-[#173D32]">
                    {cart.restaurant_name}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#F8F7F2] px-3 py-1 text-xs font-medium text-[#718078] border border-[#E6E8E2]">
                Single-restaurant cart
              </span>
            </div>

            <div className="divide-y divide-[#E6E8E2] rounded-2xl border border-[#E6E8E2] bg-white shadow-xs">
              {cart.items.map((item) => {
                const busy = mutatingDishId === item.dish_id;
                return (
                  <div
                    key={item.dish_id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <h3 className="text-base font-semibold text-[#173D32]">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#718078]">
                        ₹{item.unit_price} each
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="inline-flex items-center rounded-xl border border-[#E6E8E2] bg-[#F8F7F2] p-1">
                        <button
                          type="button"
                          disabled={busy}
                          aria-label={`Decrease quantity of ${item.name}`}
                          onClick={() =>
                            void handleQuantityChange(
                              item.dish_id,
                              item.quantity - 1,
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#173D32] hover:bg-white disabled:opacity-50"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-8 text-center text-sm font-semibold text-[#173D32]">
                          {busy ? "…" : item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={busy || item.quantity >= 50}
                          aria-label={`Increase quantity of ${item.name}`}
                          onClick={() =>
                            void handleQuantityChange(
                              item.dish_id,
                              item.quantity + 1,
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#173D32] hover:bg-white disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="min-w-16 text-right text-sm font-bold text-[#173D32]">
                        ₹{item.line_total}
                      </span>

                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Remove ${item.name}`}
                        onClick={() => void handleRemove(item.dish_id)}
                        className="rounded-lg p-2 text-[#718078] hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary & Checkout Confirmation Column */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E6E8E2] bg-white p-6 shadow-xs">
              <h2 className="text-lg font-semibold text-[#173D32]">
                Order Summary
              </h2>

              <dl className="mt-4 space-y-2.5 border-b border-[#E6E8E2] pb-4 text-sm">
                <div className="flex justify-between text-[#718078]">
                  <dt>Subtotal</dt>
                  <dd className="font-medium text-[#173D32]">
                    ₹{cart.subtotal}
                  </dd>
                </div>
                <div className="flex justify-between text-[#718078]">
                  <dt>Delivery &amp; taxes</dt>
                  <dd className="text-xs font-medium text-[#087F5B]">
                    Not charged (catalogue total)
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between text-base font-bold text-[#173D32]">
                <span>Total</span>
                <span>₹{cart.total}</span>
              </div>

              {!preview ? (
                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    disabled={previewLoading}
                    onClick={() => void handleCreatePreview()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#087F5B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#066649] disabled:opacity-60"
                  >
                    {previewLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Generating Quote...
                      </>
                    ) : (
                      <>
                        Review Order Quote
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                  <p className="text-center text-xs text-[#718078]">
                    Creates a 10-minute verified quote. No order is placed until
                    you explicitly confirm.
                  </p>
                </div>
              ) : (
                <div className="mt-6 rounded-2xl border border-[#087F5B]/30 bg-[#E8F0E8]/60 p-4 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#173D32]">
                      <ShieldCheck className="h-4 w-4 text-[#087F5B]" />
                      Verified Order Quote
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#718078]">
                      <Clock className="h-3 w-3" />
                      Expires{" "}
                      {new Date(preview.expires_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <div className="rounded-xl border border-[#E6E8E2] bg-white p-3 text-xs space-y-1.5">
                    <p className="font-semibold text-[#173D32]">
                      {preview.restaurant.name}
                    </p>
                    {preview.items.map((item) => (
                      <div
                        key={item.dish_id}
                        className="flex justify-between text-[#718078]"
                      >
                        <span>
                          {item.quantity} × {item.name}
                        </span>
                        <span className="font-medium text-[#173D32]">
                          ₹{item.line_total}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-[#E6E8E2] pt-1.5 font-bold text-[#173D32]">
                      <span>Confirmed Total</span>
                      <span>₹{preview.total}</span>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#173D32]">
                    <input
                      type="checkbox"
                      checked={confirmedChecked}
                      onChange={(e) => setConfirmedChecked(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-[#E6E8E2] accent-[#087F5B]"
                    />
                    <span>
                      I explicitly confirm placing this order from{" "}
                      <strong>{preview.restaurant.name}</strong> for{" "}
                      <strong>₹{preview.total}</strong>.
                    </span>
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPreview(null);
                        setConfirmedChecked(false);
                      }}
                      className="rounded-xl border border-[#E6E8E2] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#718078] hover:text-[#173D32]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!confirmedChecked || placingOrder}
                      onClick={() => void handleConfirmAndPlaceOrder()}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#087F5B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#066649] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {placingOrder ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Placing Order...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Confirm &amp; Place Order
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
