"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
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
import { FoodImage } from "@/components/FoodImage";
import { formatPriceBand } from "@/components/RestaurantCard";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getDishImage } from "@/lib/food-images";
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
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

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

  const menuCategories = useMemo(() => {
    if (!restaurant) return ["All"];
    const cats = new Set<string>();
    for (const d of dishes) {
      cats.add(getDishImage(d.name, restaurant.cuisine).category);
    }
    return ["All", ...Array.from(cats)];
  }, [dishes, restaurant]);

  const visibleDishes = useMemo(() => {
    if (!restaurant || selectedCategory === "All") return dishes;
    return dishes.filter(
      (d) => getDishImage(d.name, restaurant.cuisine).category === selectedCategory,
    );
  }, [dishes, restaurant, selectedCategory]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-72 animate-pulse rounded-3xl border border-white/[0.08] bg-[#242424]" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]"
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
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#E8D8BD] hover:text-[#F07832]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to restaurants
        </Link>
        <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-200">
          <p className="font-semibold">Restaurant not available</p>
          <p className="mt-1 text-red-200/80">{error ?? "Restaurant not found."}</p>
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
        className="inline-flex items-center gap-2 text-sm font-medium text-[#B8B8B8] transition-colors hover:text-[#E8D8BD]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Discover Restaurants
      </Link>

      {/* Restaurant Cover & Info */}
      <section className="mt-5 overflow-hidden rounded-3xl border border-white/[0.08] bg-[#242424] shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
        <div className="relative">
          <CuisineVisual cuisine={restaurant.cuisine} compact />
          <div className="absolute bottom-4 left-6 z-10">
            <span className="rounded-full border border-white/15 bg-[#151515]/80 px-3 py-1 text-[11px] font-medium text-[#E8D8BD] backdrop-blur-md">
              {restaurant.cuisine} Culinary Showcase
            </span>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#F07832]/30 bg-[#F07832]/15 px-3 py-1 text-xs font-semibold text-[#F07832]">
                  {restaurant.cuisine}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    restaurant.is_open
                      ? "border border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                      : "border border-white/10 bg-[#1E1E1E] text-[#B8B8B8]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      restaurant.is_open ? "bg-emerald-400" : "bg-[#B8B8B8]"
                    }`}
                  />
                  {restaurant.is_open ? "Open for orders" : "Currently closed"}
                </span>
                <span className="rounded-full border border-white/10 bg-[#1E1E1E] px-3 py-1 text-xs font-semibold text-[#E8D8BD]">
                  {formatPriceBand(restaurant.price_band)}
                </span>
              </div>

              <h1 className="font-serif-luxury mt-3.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {restaurant.name}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#B8B8B8]">
                {restaurant.description}
              </p>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#1E1E1E] px-4 py-3">
              <Star className="h-5 w-5 fill-[#F07832] text-[#F07832]" />
              <div>
                <p className="text-lg font-bold leading-none text-white">
                  {restaurant.rating.toFixed(1)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#B8B8B8]">Rating</p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-6 border-t border-white/[0.08] pt-4 text-xs font-medium text-[#B8B8B8]">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[#F07832]" />
              {restaurant.city}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-[#E8D8BD]" />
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
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-red-500/30 bg-red-500/10 text-red-200"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {cartFeedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            )}
            <span>{cartFeedback.message}</span>
          </div>
          {cartFeedback.type === "success" ? (
            <Link
              href="/cart"
              className="shrink-0 rounded-xl bg-[#F07832] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D96522]"
            >
              View Cart
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Menu Filter Bar */}
      <section className="mt-8 rounded-2xl border border-white/[0.08] bg-[#1E1E1E] p-4 sm:p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="menu-diet"
              className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]"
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
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white focus:border-[#F07832] focus:outline-none"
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
              className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]"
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
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white placeholder:text-[#B8B8B8]/60 focus:border-[#F07832] focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <span className="text-xs font-medium text-[#B8B8B8]">
              {menuLoading
                ? "Filtering menu..."
                : `${visibleDishes.length} dish${visibleDishes.length === 1 ? "" : "es"} shown`}
            </span>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-3">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]">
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
                    ? "border-[#F07832] bg-[#F07832] text-white"
                    : "border-white/10 bg-[#242424] text-[#B8B8B8] hover:border-[#E8D8BD]/40 hover:text-white"
                }`}
              >
                No {allergen.replace("_", " ")}
              </button>
            );
          })}
        </div>
      </section>

      {/* Menu Categories & Items Grid */}
      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-serif-luxury text-2xl font-semibold tracking-tight text-white">
            Curated Menu
          </h2>
          {menuCategories.length > 2 ? (
            <div className="flex flex-wrap gap-2">
              {menuCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full border px-3.5 py-1 text-xs font-medium transition-colors ${
                    selectedCategory === cat
                      ? "border-[#F07832] bg-[#F07832] text-white"
                      : "border-white/10 bg-[#242424] text-[#B8B8B8] hover:border-[#E8D8BD]/40 hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {visibleDishes.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#242424] p-10 text-center">
            <p className="font-serif-luxury text-lg font-semibold text-white">
              No dishes match your selected filters
            </p>
            <p className="mt-1 text-sm text-[#B8B8B8]">
              Try clearing the dietary, category, or allergen filters to view the
              full menu.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {visibleDishes.map((dish) => {
              const inCartQty = cartQtyForDish(dish.id);
              const isAdding = addingDishId === dish.id;
              const dishImg = getDishImage(dish.name, restaurant.cuisine);
              return (
                <article
                  key={dish.id}
                  className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#242424] p-4 sm:p-5 shadow-sm transition-all duration-200 hover:border-[#F07832]/40"
                >
                  <div className="flex gap-4">
                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#1E1E1E]">
                      <FoodImage
                        src={dishImg.src}
                        alt={dishImg.alt}
                        fallbackLabel={dish.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                              dish.veg_type === "veg"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : dish.veg_type === "egg"
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-[#F07832]/15 text-[#F07832]"
                            }`}
                          >
                            {dish.veg_type === "veg"
                              ? "VEG"
                              : dish.veg_type === "egg"
                                ? "EGG"
                                : "NON-VEG"}
                          </span>
                          {dish.jain_friendly ? (
                            <span className="rounded-full border border-[#E8D8BD]/30 bg-[#1E1E1E] px-2 py-0.5 text-[10px] font-medium text-[#E8D8BD]">
                              Jain Friendly
                            </span>
                          ) : null}
                        </div>

                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-white">
                          <Star className="h-3.5 w-3.5 fill-[#F07832] text-[#F07832]" />
                          {dish.rating.toFixed(1)}
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-semibold text-white">
                        {dish.name}
                      </h3>

                      <p className="mt-1 text-xs text-[#B8B8B8]">
                        {dishImg.category} · Prepared fresh in {dish.prep_minutes} mins
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#B8B8B8]">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="h-3.5 w-3.5 text-[#F07832]" />
                          Spice {dish.spice_level}/5
                        </span>
                        {dish.allergens.length > 0 ? (
                          <span className="text-[#E8D8BD]/80">
                            Contains {dish.allergens.map((a) => a.replace("_", " ")).join(", ")}
                          </span>
                        ) : (
                          <span>No listed allergens</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3.5">
                    <span className="text-lg font-bold text-white">
                      ₹{dish.price}
                    </span>

                    <button
                      type="button"
                      disabled={!restaurant.is_open || isAdding}
                      onClick={() => void handleAddToCart(dish)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F07832] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#D96522] disabled:cursor-not-allowed disabled:bg-[#1E1E1E] disabled:text-[#B8B8B8]/50"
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
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#F07832]/40 bg-[#1E1E1E]/95 px-5 py-3.5 text-white shadow-[0_14px_40px_rgba(0,0,0,0.65)] backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F07832]/15 text-[#F07832]">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div className="text-sm">
                <p className="font-semibold text-white">
                  {cartItemCount} item{cartItemCount === 1 ? "" : "s"} · ₹
                  {cart.total}
                </p>
                <p className="text-xs text-[#E8D8BD]">
                  From {cart.restaurant_name}
                </p>
              </div>
            </div>
            <Link
              href="/cart"
              className="rounded-xl bg-[#F07832] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#D96522]"
            >
              Proceed to Cart
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
