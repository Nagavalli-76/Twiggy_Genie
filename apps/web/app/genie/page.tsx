"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  Wrench,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { FoodImage } from "@/components/FoodImage";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getDishImage } from "@/lib/food-images";
import {
  callMcpTool,
  parsePromptToMcpIntent,
} from "@/lib/genie-client";
import type {
  CartView,
  Dish,
  OrderPreviewResponse,
  OrderRecord,
  RecommendationItem,
  Restaurant,
} from "@/lib/types";

const SUGGESTED_PROMPTS = [
  "Find vegetarian restaurants near me.",
  "Show affordable restaurants.",
  "Show food without peanuts.",
  "Recommend South Indian food.",
  "Show my cart",
  "Prepare order preview for checkout",
];

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  toolName?: string;
  restaurants?: Restaurant[];
  recommendations?: RecommendationItem[];
  menu?: { restaurant_id: string; restaurant_name?: string; items: Dish[] };
  cart?: CartView;
  preview?: OrderPreviewResponse & { idempotency_key: string; next_step?: string };
  order?: OrderRecord;
  isError?: boolean;
}

function GenieChatContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const { token, user, authLoading, refreshCart, signOut } = useAuth();

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Welcome to Twiggy Genie. Ask me to search restaurants, filter dishes by diet or allergens, manage your cart, or prepare an order quote for your confirmation.",
    },
  ]);
  const [input, setInput] = useState(initialQuery);
  const [sending, setSending] = useState(false);
  const [confirmingPreviewId, setConfirmingPreviewId] = useState<string | null>(
    null,
  );
  const autoRanQuery = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const promptText = rawText.trim();
      if (!promptText || !token || sending) return;

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        text: promptText,
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setSending(true);

      const intent = parsePromptToMcpIntent(promptText, user?.profile);

      try {
        const result = await callMcpTool<Record<string, unknown>>(
          token,
          intent.tool,
          intent.args,
        );

        const data = result.structuredContent;
        if (result.isError || (data && typeof data.error === "string")) {
          setMessages((prev) => [
            ...prev,
            {
              id: `err-${Date.now()}`,
              role: "assistant",
              toolName: intent.tool,
              text:
                typeof data?.error === "string"
                  ? data.error
                  : "The backend tool could not complete that request.",
              isError: true,
            },
          ]);
          return;
        }

        if (intent.tool === "search_restaurants") {
          const items = (data.items as Restaurant[] | undefined) ?? [];
          setMessages((prev) => [
            ...prev,
            {
              id: `res-${Date.now()}`,
              role: "assistant",
              toolName: intent.tool,
              text:
                items.length > 0
                  ? `Found ${items.length} matching restaurant${
                      items.length === 1 ? "" : "s"
                    } from the verified catalogue:`
                  : "No restaurants matched those criteria. Try another city or cuisine.",
              restaurants: items,
            },
          ]);
        } else if (intent.tool === "get_recommendations") {
          const items = Array.isArray(data)
            ? (data as RecommendationItem[])
            : ((data.result as RecommendationItem[] | undefined) ?? []);
          setMessages((prev) => [
            ...prev,
            {
              id: `rec-${Date.now()}`,
              role: "assistant",
              toolName: intent.tool,
              text:
                items.length > 0
                  ? `Here are ${items.length} top-rated dishes matching your preferences:`
                  : "No dishes matched those dietary or allergen filters.",
              recommendations: items,
            },
          ]);
        } else if (intent.tool === "get_restaurant_details") {
          const restaurant = data as unknown as Restaurant;
          setMessages((prev) => [
            ...prev,
            {
              id: `rest-${Date.now()}`,
              role: "assistant",
              toolName: intent.tool,
              text: `${restaurant.name} (${restaurant.cuisine}) in ${restaurant.city}:`,
              restaurants: [restaurant],
            },
          ]);
        } else if (intent.tool === "get_menu") {
          const items = (data.items as Dish[] | undefined) ?? [];
          setMessages((prev) => [
            ...prev,
            {
              id: `menu-${Date.now()}`,
              role: "assistant",
              toolName: intent.tool,
              text: `Menu for ${(data.restaurant_name as string) ?? (data.restaurant_id as string)} (${items.length} items):`,
              menu: {
                restaurant_id: String(data.restaurant_id ?? ""),
                restaurant_name: data.restaurant_name as string | undefined,
                items: items.slice(0, 8),
              },
            },
          ]);
        } else if (intent.tool === "manage_cart") {
          const cart = data as unknown as CartView;
          await refreshCart();
          setMessages((prev) => [
            ...prev,
            {
              id: `cart-${Date.now()}`,
              role: "assistant",
              toolName: intent.tool,
              text:
                cart.items.length > 0
                  ? `Your cart from ${cart.restaurant_name} (Total ₹${cart.total}):`
                  : "Your shopping cart is currently empty.",
              cart,
            },
          ]);
        } else if (intent.tool === "place_order") {
          const preview = data as unknown as OrderPreviewResponse & {
            idempotency_key: string;
            next_step?: string;
          };
          setMessages((prev) => [
            ...prev,
            {
              id: `prev-${Date.now()}`,
              role: "assistant",
              toolName: intent.tool,
              text: "Here is your verified order quote. Please review the items and total and click Confirm & Place Order below to submit:",
              preview,
            },
          ]);
        } else if (
          intent.tool === "track_order" ||
          intent.tool === "cancel_order"
        ) {
          const order = data as unknown as OrderRecord;
          setMessages((prev) => [
            ...prev,
            {
              id: `ord-${Date.now()}`,
              role: "assistant",
              toolName: intent.tool,
              text:
                intent.tool === "cancel_order"
                  ? `Order ${order.id} has been cancelled.`
                  : `Order ${order.id} is currently ${order.status.replaceAll("_", " ")}.`,
              order,
            },
          ]);
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          signOut();
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            toolName: intent.tool,
            text:
              err instanceof Error
                ? err.message
                : "Failed to communicate with the MCP server.",
            isError: true,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [token, sending, user?.profile, refreshCart, signOut],
  );

  useEffect(() => {
    if (
      !authLoading &&
      token &&
      initialQuery &&
      !autoRanQuery.current
    ) {
      autoRanQuery.current = true;
      void sendPrompt(initialQuery);
    }
  }, [authLoading, token, initialQuery, sendPrompt]);

  const handleQuickAddDish = async (restaurantId: string, dish: Dish) => {
    if (!token) return;
    setSending(true);
    try {
      const res = await callMcpTool<CartView & { error?: string }>(
        token,
        "manage_cart",
        {
          action: "add",
          restaurant_id: restaurantId,
          dish_id: dish.id,
          quantity: 1,
        },
      );
      if (res.isError || res.structuredContent?.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `cart-err-${Date.now()}`,
            role: "assistant",
            toolName: "manage_cart",
            text:
              res.structuredContent?.error ?? "Could not add dish to cart.",
            isError: true,
          },
        ]);
      } else {
        await refreshCart();
        setMessages((prev) => [
          ...prev,
          {
            id: `cart-add-${Date.now()}`,
            role: "assistant",
            toolName: "manage_cart",
            text: `Added ${dish.name} (₹${dish.price}) to your cart.`,
            cart: res.structuredContent,
          },
        ]);
      }
    } finally {
      setSending(false);
    }
  };

  const handleConfirmPreview = async (
    preview: OrderPreviewResponse & { idempotency_key: string },
  ) => {
    if (!token) return;
    setConfirmingPreviewId(preview.preview_id);
    try {
      const res = await callMcpTool<OrderRecord & { error?: string }>(
        token,
        "place_order",
        {
          preview_id: preview.preview_id,
          idempotency_key: preview.idempotency_key,
          confirmed: true,
        },
      );
      if (res.isError || res.structuredContent?.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ord-err-${Date.now()}`,
            role: "assistant",
            toolName: "place_order",
            text:
              res.structuredContent?.error ??
              "Could not confirm and place order.",
            isError: true,
          },
        ]);
      } else {
        await refreshCart();
        setMessages((prev) => [
          ...prev,
          {
            id: `ord-ok-${Date.now()}`,
            role: "assistant",
            toolName: "place_order",
            text: `Order confirmed and placed! Status: ${res.structuredContent.status}.`,
            order: res.structuredContent,
          },
        ]);
      }
    } finally {
      setConfirmingPreviewId(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-3xl border border-white/[0.08] bg-[#242424]" />
      </div>
    );
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <AuthGate
          title="Sign in to chat with Twiggy Genie"
          description="Genie executes authenticated MCP tools (/mcp) on your behalf to search restaurants, manage your cart, and prepare confirmed orders."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col px-4 py-8 sm:px-6 lg:px-8">
      {/* Assistant Identity & Honest Integration Boundary Banner */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#1E1E1E] p-4 sm:p-5 shadow-[0_12px_36px_rgba(0,0,0,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#F07832]/30 bg-[#242424] text-[#F07832]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif-luxury text-xl font-semibold text-white">
                Twiggy Genie Concierge
              </h1>
              <p className="text-xs text-[#B8B8B8]">
                Connected to live backend MCP server (<code className="text-[#E8D8BD]">/mcp</code>) · 8 verified tools
              </p>
            </div>
          </div>

          <Link
            href="/cart"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#242424] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-[#F07832]"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#F07832]" />
            View Cart
          </Link>
        </div>

        <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-[#151515] px-3.5 py-2.5 text-xs text-[#B8B8B8]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#F07832]" />
          <span>
            <strong className="text-[#E8D8BD]">Integration boundary:</strong> No external LLM provider is
            configured in the backend (<code className="text-[#E8D8BD]">AI_API_KEY</code> is unused). Your
            prompts are parsed deterministically and executed against real
            backend MCP tools.
          </span>
        </div>
      </div>

      {/* Chat Messages Area */}
      <div className="mt-4 flex-1 space-y-4 rounded-3xl border border-white/[0.08] bg-[#1E1E1E] p-4 sm:p-6 min-h-[440px] max-h-[60vh] overflow-y-auto shadow-[0_16px_44px_rgba(0,0,0,0.35)]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-[#F07832] text-white shadow-sm"
                  : msg.isError
                    ? "border border-red-500/30 bg-red-500/10 text-red-200"
                    : "border border-white/[0.08] bg-[#242424] text-white"
              }`}
            >
              {msg.toolName ? (
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#151515] px-2.5 py-0.5 text-[10px] font-semibold text-[#E8D8BD]">
                  <Wrench className="h-3 w-3 text-[#F07832]" />
                  MCP: {msg.toolName}
                </div>
              ) : null}

              <p className="flex items-start gap-2">
                {msg.isError ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                ) : null}
                <span>{msg.text}</span>
              </p>

              {/* Restaurant Cards */}
              {msg.restaurants && msg.restaurants.length > 0 ? (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {msg.restaurants.map((r) => (
                    <Link
                      key={r.id}
                      href={`/restaurants/${r.id}`}
                      className="block rounded-xl border border-white/[0.08] bg-[#1E1E1E] p-3 transition-colors hover:border-[#F07832]/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white">
                          {r.name}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8D8BD]">
                          <Star className="h-3 w-3 fill-[#F07832] text-[#F07832]" />
                          {r.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#B8B8B8]">
                        {r.cuisine} · {r.city} ·{" "}
                        {r.is_open ? "Open" : "Closed"}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : null}

              {/* Recommendation Cards */}
              {msg.recommendations && msg.recommendations.length > 0 ? (
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  {msg.recommendations.slice(0, 6).map(({ restaurant, dish }) => {
                    const dishImg = getDishImage(dish.name, restaurant.cuisine);
                    return (
                      <div
                        key={dish.id}
                        className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#1E1E1E] p-3"
                      >
                        <div className="flex gap-3">
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#151515]">
                            <FoodImage
                              src={dishImg.src}
                              alt={dishImg.alt}
                              fallbackLabel={dish.name}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-semibold uppercase text-[#E8D8BD]">
                                {dish.veg_type}
                              </span>
                              <span className="text-xs font-bold text-white">
                                ₹{dish.price}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs font-semibold text-white">
                              {dish.name}
                            </p>
                            <p className="truncate text-[11px] text-[#B8B8B8]">
                              {restaurant.name} ({restaurant.city})
                            </p>
                          </div>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-white/[0.08] pt-2">
                          <Link
                            href={`/restaurants/${restaurant.id}`}
                            className="text-xs font-medium text-[#E8D8BD] hover:text-[#F07832]"
                          >
                            View Menu
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              void handleQuickAddDish(restaurant.id, dish)
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#F07832] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#D96522]"
                          >
                            <Plus className="h-3 w-3" />
                            Add
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {/* Menu Items */}
              {msg.menu && msg.menu.items.length > 0 ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {msg.menu.items.map((dish) => (
                    <div
                      key={dish.id}
                      className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#1E1E1E] p-3"
                    >
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {dish.name}
                        </p>
                        <p className="text-[11px] text-[#B8B8B8]">
                          ₹{dish.price} · {dish.veg_type}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickAddDish(msg.menu!.restaurant_id, dish)
                        }
                        className="rounded-lg bg-[#F07832] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#D96522]"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Order Preview Confirmation Card */}
              {msg.preview ? (
                <div className="mt-3 space-y-2.5 rounded-xl border border-[#F07832]/35 bg-[#1E1E1E] p-4">
                  <p className="text-xs font-bold text-[#E8D8BD]">
                    {msg.preview.restaurant.name} · Quote Total ₹
                    {msg.preview.total}
                  </p>
                  <ul className="space-y-1 text-xs text-[#B8B8B8]">
                    {msg.preview.items.map((item) => (
                      <li key={item.dish_id} className="flex justify-between">
                        <span>
                          {item.quantity} × {item.name}
                        </span>
                        <span className="font-semibold text-white">
                          ₹{item.line_total}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    disabled={confirmingPreviewId === msg.preview.preview_id}
                    onClick={() => void handleConfirmPreview(msg.preview!)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#F07832] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D96522] disabled:opacity-50"
                  >
                    {confirmingPreviewId === msg.preview.preview_id ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Confirming...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirm &amp; Place Order (₹{msg.preview.total})
                      </>
                    )}
                  </button>
                </div>
              ) : null}

              {/* Placed / Tracked Order */}
              {msg.order ? (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#1E1E1E] p-3 text-xs">
                  <div>
                    <p className="font-semibold text-white">
                      {msg.order.restaurant_name} · ₹{msg.order.total}
                    </p>
                    <p className="text-[#B8B8B8]">
                      Status: {msg.order.status.replaceAll("_", " ")}
                    </p>
                  </div>
                  <Link
                    href={`/orders/${msg.order.id}`}
                    className="rounded-lg bg-[#F07832]/15 px-3 py-1.5 font-semibold text-[#F07832] hover:bg-[#F07832] hover:text-white"
                  >
                    Track
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        ))}

        {sending ? (
          <div className="flex w-fit items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#242424] px-4 py-3 text-xs font-medium text-[#E8D8BD]">
            <Loader2 className="h-4 w-4 animate-spin text-[#F07832]" />
            Calling backend MCP tool...
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {/* Suggested Prompts */}
      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={sending}
            onClick={() => void sendPrompt(prompt)}
            className="rounded-full border border-white/10 bg-[#242424] px-3.5 py-1.5 text-xs font-medium text-[#E8D8BD] transition-colors hover:border-[#F07832] hover:text-white disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Genie to find restaurants, filter dishes, or preview checkout..."
          aria-label="Message Twiggy Genie"
          className="flex-1 rounded-2xl border border-white/10 bg-[#242424] px-4 py-3 text-sm text-white placeholder:text-[#B8B8B8]/70 focus:border-[#F07832] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F07832] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#D96522] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}

export default function GeniePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="h-96 animate-pulse rounded-3xl border border-white/[0.08] bg-[#242424]" />
        </div>
      }
    >
      <GenieChatContent />
    </Suspense>
  );
}
