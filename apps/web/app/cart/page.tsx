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
import { FoodImage } from "@/components/FoodImage";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getDishImage } from "@/lib/food-images";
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
        <div className="h-64 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]" />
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
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F07832]">
            Your Order Bag
          </p>
          <h1 className="font-serif-luxury mt-1.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Shopping Cart
          </h1>
        </div>
        {cart.restaurant_id ? (
          <Link
            href={`/restaurants/${cart.restaurant_id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E8D8BD] transition-colors hover:text-[#F07832]"
          >
            Add more from {cart.restaurant_name}
            <ArrowRight className="h-4 w-4" />
          </Link>
        ) : null}
      </div>

      {actionError || cartError ? (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
          <span>{actionError ?? cartError}</span>
        </div>
      ) : null}

      {cartLoading && cart.items.length === 0 ? (
        <div className="mt-6 h-64 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]" />
      ) : cart.items.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-white/[0.08] bg-[#242424] p-12 text-center shadow-[0_14px_40px_rgba(0,0,0,0.35)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F07832]/30 bg-[#1E1E1E] text-[#F07832]">
            <ShoppingBag className="h-7 w-7" />
          </div>
          <h2 className="font-serif-luxury mt-4 text-2xl font-semibold text-white">
            Your cart is empty
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#B8B8B8]">
            Explore our verified restaurants or ask Genie for dish
            recommendations to start building your meal.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-2 rounded-xl bg-[#F07832] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D96522]"
            >
              Browse Restaurants
            </Link>
            <Link
              href="/genie"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#1E1E1E] px-5 py-2.5 text-sm font-semibold text-[#E8D8BD] transition-colors hover:border-[#F07832] hover:text-white"
            >
              Ask Twiggy Genie
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Cart Items Column */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#1E1E1E] px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#F07832]/30 bg-[#242424] text-[#F07832]">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium text-[#B8B8B8]">
                    Ordering from
                  </p>
                  <p className="font-serif-luxury text-base font-semibold text-white">
                    {cart.restaurant_name}
                  </p>
                </div>
              </div>
              <span className="rounded-full border border-white/10 bg-[#242424] px-3 py-1 text-xs font-medium text-[#E8D8BD]">
                Single-restaurant cart
              </span>
            </div>

            <div className="divide-y divide-white/[0.08] rounded-2xl border border-white/[0.08] bg-[#242424] shadow-[0_12px_32px_rgba(0,0,0,0.3)]">
              {cart.items.map((item) => {
                const busy = mutatingDishId === item.dish_id;
                const dishImg = getDishImage(item.name);
                return (
                  <div
                    key={item.dish_id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#1E1E1E]">
                        <FoodImage
                          src={dishImg.src}
                          alt={dishImg.alt}
                          fallbackLabel={item.name}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-white">
                          {item.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#B8B8B8]">
                          ₹{item.unit_price} each
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="inline-flex items-center rounded-xl border border-white/10 bg-[#1E1E1E] p-1">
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
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-white hover:bg-[#242424] disabled:opacity-50"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-8 text-center text-sm font-semibold text-white">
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
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-white hover:bg-[#242424] disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <span className="min-w-16 text-right text-sm font-bold text-white">
                        ₹{item.line_total}
                      </span>

                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Remove ${item.name}`}
                        onClick={() => void handleRemove(item.dish_id)}
                        className="rounded-lg p-2 text-[#B8B8B8] transition-colors hover:bg-red-500/15 hover:text-red-400 disabled:opacity-50"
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
            <div className="rounded-2xl border border-white/[0.08] bg-[#242424] p-6 shadow-[0_14px_40px_rgba(0,0,0,0.35)]">
              <h2 className="font-serif-luxury text-xl font-semibold text-white">
                Order Summary
              </h2>

              <dl className="mt-4 space-y-2.5 border-b border-white/[0.08] pb-4 text-sm">
                <div className="flex justify-between text-[#B8B8B8]">
                  <dt>Subtotal</dt>
                  <dd className="font-medium text-white">
                    ₹{cart.subtotal}
                  </dd>
                </div>
                <div className="flex justify-between text-[#B8B8B8]">
                  <dt>Delivery &amp; taxes</dt>
                  <dd className="text-xs font-medium text-[#E8D8BD]">
                    Not charged (catalogue total)
                  </dd>
                </div>
              </dl>

              <div className="mt-4 flex items-center justify-between text-base font-bold text-white">
                <span>Total</span>
                <span>₹{cart.total}</span>
              </div>

              {!preview ? (
                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    disabled={previewLoading}
                    onClick={() => void handleCreatePreview()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#F07832] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#D96522] disabled:opacity-60"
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
                  <p className="text-center text-xs text-[#B8B8B8]">
                    Creates a 10-minute verified quote. No order is placed until
                    you explicitly confirm.
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-4 rounded-2xl border border-[#F07832]/35 bg-[#1E1E1E] p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <ShieldCheck className="h-4 w-4 text-[#F07832]" />
                      Verified Order Quote
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#E8D8BD]">
                      <Clock className="h-3 w-3" />
                      Expires{" "}
                      {new Date(preview.expires_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#151515] p-3 text-xs">
                    <p className="font-semibold text-[#E8D8BD]">
                      {preview.restaurant.name}
                    </p>
                    {preview.items.map((item) => (
                      <div
                        key={item.dish_id}
                        className="flex justify-between text-[#B8B8B8]"
                      >
                        <span>
                          {item.quantity} × {item.name}
                        </span>
                        <span className="font-medium text-white">
                          ₹{item.line_total}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-white/[0.08] pt-1.5 font-bold text-white">
                      <span>Confirmed Total</span>
                      <span>₹{preview.total}</span>
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#B8B8B8]">
                    <input
                      type="checkbox"
                      checked={confirmedChecked}
                      onChange={(e) => setConfirmedChecked(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-white/20 accent-[#F07832]"
                    />
                    <span>
                      I explicitly confirm placing this order from{" "}
                      <strong className="text-white">{preview.restaurant.name}</strong> for{" "}
                      <strong className="text-white">₹{preview.total}</strong>.
                    </span>
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPreview(null);
                        setConfirmedChecked(false);
                      }}
                      className="rounded-xl border border-white/10 bg-[#242424] px-3.5 py-2.5 text-xs font-semibold text-[#B8B8B8] hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={!confirmedChecked || placingOrder}
                      onClick={() => void handleConfirmAndPlaceOrder()}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#F07832] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#D96522] disabled:cursor-not-allowed disabled:opacity-50"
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
