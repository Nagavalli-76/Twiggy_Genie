"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  MapPin,
  Plus,
  ShoppingBag,
  Star,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { CuisineVisual } from "@/components/CuisineVisual";
import { formatPriceBand } from "@/components/RestaurantCard";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { ALLERGENS, type Dish, type Restaurant } from "@/lib/types";

export default function RestaurantMenuPage() {
  const params = useParams<{ id: string }>();
  const restaurantId = params?.id;
  const { token, cart, setCart } = useAuth();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuLoading, setMenuLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [diet, setDiet] = useState<string>("");
  const [excludedAllergens, setExcludedAllergens] = useState<string[]>([]);
  const [maxPrice, setMaxPrice] = useState<string>("");

  const [addingDishId, setAddingDishId] = useState<string | null>(null);
  const [cartFeedback, setCartFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);

  const loadInitial = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);
    setError(null);
    try {
      const [restData, menuData] = await Promise.all([
        api.getRestaurant(restaurantId),
        api.getRestaurantMenu(restaurantId),
      ]);
      setRestaurant(restData);
      setDishes(menuData.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load restaurant menu.",
      );
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const applyMenuFilters = useCallback(
    async (nextDiet: string, nextAllergens: string[], nextMaxPrice: string) => {
      if (!restaurantId) return;
      setMenuLoading(true);
      try {
        const parsedMax = nextMaxPrice ? Number.parseFloat(nextMaxPrice) : NaN;
        const menuData = await api.getRestaurantMenu(restaurantId, {
          diet: nextDiet || undefined,
          allergens: nextAllergens,
          max_price: Number.isFinite(parsedMax) ? parsedMax : undefined,
        });
        setDishes(menuData.items);
      } catch (err) {
        setCartFeedback({
          type: "error",
          message:
            err instanceof Error ? err.message : "Failed to filter menu.",
        });
      } finally {
        setMenuLoading(false);
      }
    },
    [restaurantId],
  );

  const toggleAllergen = (allergen: string) => {
    const next = excludedAllergens.includes(allergen)
      ? excludedAllergens.filter((a) => a !== allergen)
      : [...excludedAllergens, allergen];
    setExcludedAllergens(next);
    void applyMenuFilters(diet, next, maxPrice);
  };

  const handleAddToCart = async (dish: Dish) => {
    setCartFeedback(null);
    if (!token) {
      setShowAuthPrompt(true);
      return;
    }
    if (!restaurant) return;

    setAddingDishId(dish.id);
    try {
      const updated = await api.addCartItem(token, {
        restaurant_id: restaurant.id,
        dish_id: dish.id,
        quantity: 1,
      });
      setCart(updated);
      setCartFeedback({
        type: "success",
        message: `Added ${dish.name} to your cart.`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setShowAuthPrompt(true);
      } else {
        setCartFeedback({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Could not add item to cart.",
        });
      }
    } finally {
      setAddingDishId(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-56 animate-pulse rounded-3xl border border-[#E6E8E2] bg-white" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-40 animate-pulse rounded-2xl border border-[#E6E8E2] bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <Link
          href="/restaurants"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#087F5B] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to restaurants
        </Link>
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          <p className="font-semibold">Restaurant not available</p>
          <p className="mt-1">{error ?? "Restaurant not found."}</p>
        </div>
      </div>
    );
  }

  const cartQtyForDish = (dishId: string) =>
    cart.items.find((item) => item.dish_id === dishId)?.quantity ?? 0;

  const cartItemCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/restaurants"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#718078] hover:text-[#087F5B]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Discover Restaurants
      </Link>

      {/* Restaurant Header Card */}
      <section className="mt-5 overflow-hidden rounded-3xl border border-[#E6E8E2] bg-white shadow-xs">
        <CuisineVisual cuisine={restaurant.cuisine} compact />
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#E8F0E8] px-3 py-1 text-xs font-semibold text-[#087F5B]">
                  {restaurant.cuisine}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    restaurant.is_open
                      ? "bg-[#E8F0E8] text-[#087F5B]"
                      : "bg-[#F8F7F2] text-[#718078] border border-[#E6E8E2]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      restaurant.is_open ? "bg-[#087F5B]" : "bg-[#718078]"
                    }`}
                  />
                  {restaurant.is_open ? "Open for orders" : "Currently closed"}
                </span>
                <span className="rounded-full border border-[#E6E8E2] bg-[#F8F7F2] px-3 py-1 text-xs font-semibold text-[#173D32]">
                  {formatPriceBand(restaurant.price_band)}
                </span>
              </div>

              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#173D32]">
                {restaurant.name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#718078]">
                {restaurant.description}
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-[#E6E8E2] bg-[#F8F7F2] px-4 py-3">
              <Star className="h-5 w-5 fill-[#F49B45] text-[#F49B45]" />
              <div>
                <p className="text-lg font-bold leading-none text-[#173D32]">
                  {restaurant.rating.toFixed(1)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#718078]">Rating</p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-[#E6E8E2] pt-4 text-xs font-medium text-[#718078]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#087F5B]" />
              {restaurant.city}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#087F5B]" />
              Open hours: {restaurant.open_hours}
            </span>
          </div>
        </div>
      </section>

      {/* Auth Gate Modal/Banner when unauthenticated user clicks Add */}
      {showAuthPrompt && !token ? (
        <div className="mt-6">
          <AuthGate
            title="Sign in to add dishes to your cart"
            description="Your cart and orders are protected by a signed Bearer token. Start a session below to continue adding items."
          />
        </div>
      ) : null}

      {/* Feedback Alert */}
      {cartFeedback ? (
        <div
          role="status"
          className={`mt-6 flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 text-sm ${
            cartFeedback.type === "success"
              ? "border-[#087F5B]/30 bg-[#E8F0E8] text-[#173D32]"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {cartFeedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087F5B]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{cartFeedback.message}</span>
          </div>
          {cartFeedback.type === "success" ? (
            <Link
              href="/cart"
              className="shrink-0 rounded-xl bg-[#087F5B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#066649]"
            >
              View Cart
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Menu Filter Bar */}
      <section className="mt-8 rounded-2xl border border-[#E6E8E2] bg-white p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="menu-diet"
              className="block text-xs font-semibold uppercase tracking-wider text-[#718078]"
            >
              Dietary Filter
            </label>
            <select
              id="menu-diet"
              value={diet}
              onChange={(e) => {
                setDiet(e.target.value);
                void applyMenuFilters(e.target.value, excludedAllergens, maxPrice);
              }}
              className="mt-1.5 w-full rounded-xl border border-[#E6E8E2] bg-[#F8F7F2] px-3 py-2 text-sm text-[#173D32] focus:border-[#087F5B] focus:bg-white focus:outline-none"
            >
              <option value="">All dishes</option>
              <option value="veg">Vegetarian only</option>
              <option value="jain">Jain friendly</option>
              <option value="nonveg">Non-vegetarian</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="menu-max-price"
              className="block text-xs font-semibold uppercase tracking-wider text-[#718078]"
            >
              Max Dish Price (₹)
            </label>
            <input
              id="menu-max-price"
              type="number"
              min={50}
              max={2000}
              placeholder="e.g. 350"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                void applyMenuFilters(diet, excludedAllergens, e.target.value);
              }}
              className="mt-1.5 w-full rounded-xl border border-[#E6E8E2] bg-[#F8F7F2] px-3 py-2 text-sm text-[#173D32] placeholder:text-[#718078] focus:border-[#087F5B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <span className="text-xs font-medium text-[#718078]">
              {menuLoading
                ? "Filtering menu..."
                : `${dishes.length} dish${dishes.length === 1 ? "" : "es"} shown`}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E6E8E2] pt-3">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-[#718078]">
            Avoid Allergens:
          </span>
          {ALLERGENS.map((allergen) => {
            const active = excludedAllergens.includes(allergen);
            return (
              <button
                key={allergen}
                type="button"
                onClick={() => toggleAllergen(allergen)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#087F5B] bg-[#087F5B] text-white"
                    : "border-[#E6E8E2] bg-[#F8F7F2] text-[#718078] hover:border-[#087F5B]/40"
                }`}
              >
                No {allergen.replace("_", " ")}
              </button>
            );
          })}
        </div>
      </section>

      {/* Menu Items Grid */}
      <section className="mt-8">
        <h2 className="text-xl font-bold tracking-tight text-[#173D32]">
          Menu
        </h2>

        {dishes.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-[#E6E8E2] bg-white p-10 text-center">
            <p className="text-base font-semibold text-[#173D32]">
              No dishes match your selected filters
            </p>
            <p className="mt-1 text-sm text-[#718078]">
              Try clearing the dietary or allergen filters to view the full
              menu.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {dishes.map((dish) => {
              const inCartQty = cartQtyForDish(dish.id);
              const isAdding = addingDishId === dish.id;
              return (
                <article
                  key={dish.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E6E8E2] bg-white p-5 shadow-xs transition-all hover:border-[#087F5B]/30"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            dish.veg_type === "veg"
                              ? "bg-[#E8F0E8] text-[#087F5B]"
                              : dish.veg_type === "egg"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-orange-50 text-[#B86314]"
                          }`}
                        >
                          {dish.veg_type === "veg"
                            ? "VEG"
                            : dish.veg_type === "egg"
                              ? "EGG"
                              : "NON-VEG"}
                        </span>
                        {dish.jain_friendly ? (
                          <span className="rounded-full border border-[#087F5B]/25 bg-[#F8F7F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#087F5B]">
                            Jain Friendly
                          </span>
                        ) : null}
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#173D32]">
                        <Star className="h-3.5 w-3.5 fill-[#F49B45] text-[#F49B45]" />
                        {dish.rating.toFixed(1)}
                      </span>
                    </div>

                    <h3 className="mt-3 text-base font-semibold text-[#173D32]">
                      {dish.name}
                    </h3>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#718078]">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3.5 w-3.5 text-[#F49B45]" />
                        Spice {dish.spice_level}/5
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {dish.prep_minutes} mins prep
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {dish.allergens.length > 0 ? (
                        dish.allergens.map((allergen) => (
                          <span
                            key={allergen}
                            className="rounded-md border border-[#E6E8E2] bg-[#F8F7F2] px-2 py-0.5 text-[11px] text-[#718078]"
                          >
                            Contains {allergen.replace("_", " ")}
                          </span>
                        ))
                      ) : (
                        <span className="rounded-md bg-[#F8F7F2] px-2 py-0.5 text-[11px] text-[#718078]">
                          No listed allergens
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#E6E8E2] pt-4">
                    <span className="text-lg font-bold text-[#173D32]">
                      ₹{dish.price}
                    </span>

                    <button
                      type="button"
                      disabled={!restaurant.is_open || isAdding}
                      onClick={() => void handleAddToCart(dish)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#087F5B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#066649] disabled:cursor-not-allowed disabled:bg-[#E6E8E2] disabled:text-[#718078]"
                    >
                      {isAdding ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      {!restaurant.is_open
                        ? "Closed"
                        : inCartQty > 0
                          ? `Add another (${inCartQty} in cart)`
                          : "Add to Cart"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Sticky Cart Bar if items in cart */}
      {cartItemCount > 0 ? (
        <div className="sticky bottom-20 z-30 mt-8 lg:bottom-6">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#087F5B]/30 bg-[#173D32] px-5 py-3.5 text-white shadow-lg">
            <div className="flex items-center gap-3">
              <ShoppingBag className="h-5 w-5 text-[#F49B45]" />
              <div className="text-sm">
                <p className="font-semibold">
                  {cartItemCount} item{cartItemCount === 1 ? "" : "s"} · ₹
                  {cart.total}
                </p>
                <p className="text-xs text-white/80">
                  From {cart.restaurant_name}
                </p>
              </div>
            </div>
            <Link
              href="/cart"
              className="rounded-xl bg-[#087F5B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#066649]"
            >
              Proceed to Cart
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
