"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Compass,
  Flame,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { CuisineIcon } from "@/components/CuisineVisual";
import { RestaurantCard } from "@/components/RestaurantCard";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CUISINES, type Dish, type Restaurant } from "@/lib/types";

const EXAMPLE_PROMPTS = [
  "Find vegetarian restaurants near me.",
  "Show high-protein meals.",
  "Find affordable restaurants.",
  "Show food without peanuts.",
  "Recommend South Indian food.",
];

interface DishPick {
  restaurant: Restaurant;
  dish: Dish;
}

export default function HomePage() {
  const router = useRouter();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [recommendations, setRecommendations] = useState<DishPick[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeCity = user?.profile?.city;
  const activeDiet =
    user?.profile?.diet && user.profile.diet !== "all"
      ? user.profile.diet
      : undefined;
  const activeAllergens = user?.profile?.allergens ?? [];

  const loadHomeData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.searchRestaurants({
        city: activeCity,
        open: true,
        limit: 6,
      });
      setRestaurants(res.items);

      // Fetch menus from top 3 open restaurants to build real personalized dish picks
      const topRestaurants = res.items.slice(0, 3);
      const menuResponses = await Promise.all(
        topRestaurants.map(async (restaurant) => {
          const menu = await api.getRestaurantMenu(restaurant.id, {
            diet: activeDiet,
            allergens: activeAllergens,
          });
          return menu.items.map((dish) => ({ restaurant, dish }));
        }),
      );

      const picks = menuResponses
        .flat()
        .sort(
          (a, b) =>
            b.dish.rating - a.dish.rating ||
            b.restaurant.rating - a.restaurant.rating,
        )
        .slice(0, 6);
      setRecommendations(picks);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load restaurants from the backend.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHomeData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCity, activeDiet, activeAllergens.join(",")]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push("/genie");
      return;
    }
    router.push(`/genie?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Hero + AI Search Section */}
      <section className="border-b border-[#E6E8E2] bg-gradient-to-b from-[#E8F0E8]/65 via-[#F8F7F2] to-[#F8F7F2]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#087F5B]/20 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#087F5B] shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#F49B45]" />
              AI-Powered Restaurant Discovery &amp; Ordering
            </span>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-[#173D32] sm:text-5xl lg:text-[54px] lg:leading-[1.1]">
              Good food. Great choices.{" "}
              <span className="text-[#087F5B]">Powered by Genie.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#718078] sm:text-lg">
              Discover restaurants, explore menus and find food that matches
              your taste with your AI food assistant.
            </p>

            {/* Conversational AI Search Box */}
            <form onSubmit={handleSearch} className="mt-8">
              <div className="flex flex-col gap-2 rounded-2xl border border-[#E6E8E2] bg-white p-2 shadow-[0_10px_35px_rgba(23,61,50,0.08)] sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-3 px-3">
                  <Search className="h-5 w-5 shrink-0 text-[#087F5B]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ask Genie what you'd love to eat today..."
                    aria-label="Ask Genie what you'd love to eat today"
                    className="w-full bg-transparent py-2.5 text-sm text-[#173D32] placeholder:text-[#718078] focus:outline-none sm:text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#087F5B] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#066649]"
                >
                  <Sparkles className="h-4 w-4" />
                  Ask Genie
                </button>
              </div>
            </form>

            {/* Example Prompts */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <Link
                  key={prompt}
                  href={`/genie?q=${encodeURIComponent(prompt)}`}
                  className="rounded-full border border-[#E6E8E2] bg-white px-3.5 py-1.5 text-xs font-medium text-[#173D32] transition-all hover:border-[#087F5B] hover:bg-[#E8F0E8] hover:text-[#087F5B]"
                >
                  {prompt}
                </Link>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs font-medium text-[#718078]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#087F5B]" />
                120 verified restaurants
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-[#087F5B]" />
                6 Indian cities
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[#F49B45]" />
                Explicit confirmation before checkout
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Cuisines */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
              Browse by Cuisine
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173D32]">
              Popular Cuisines
            </h2>
          </div>
          <Link
            href="/restaurants"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#087F5B] hover:underline"
          >
            All restaurants
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {CUISINES.map((cuisine) => (
            <Link
              key={cuisine}
              href={`/restaurants?cuisine=${encodeURIComponent(cuisine)}`}
              className="group flex flex-col items-center gap-2.5 rounded-2xl border border-[#E6E8E2] bg-white p-4 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#087F5B] hover:bg-[#E8F0E8]/40"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F8F7F2] text-[#087F5B] transition-colors group-hover:bg-white">
                <CuisineIcon cuisine={cuisine} className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold text-[#173D32]">
                {cuisine}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Restaurant Discovery */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
              {activeCity ? `Open in ${activeCity}` : "Featured Open Kitchens"}
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173D32]">
              Discover Restaurants
            </h2>
          </div>
          <Link
            href="/restaurants"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E8E2] bg-white px-4 py-2 text-sm font-semibold text-[#173D32] transition-colors hover:border-[#087F5B] hover:text-[#087F5B]"
          >
            Explore Full Directory
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {error ? (
          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Could not load restaurants</p>
                <p className="mt-0.5 text-xs text-red-700">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadHomeData()}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-red-800 border border-red-200 hover:bg-red-100"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl border border-[#E6E8E2] bg-white"
              />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        )}
      </section>

      {/* Personalized Dish Recommendations */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#E6E8E2] bg-[#E8F0E8]/60 p-6 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#087F5B]">
                {user
                  ? `Tailored for ${user.profile.city || "your city"} · ${
                      user.profile.diet || "all"
                    }`
                  : "Top Rated Dishes Right Now"}
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#173D32]">
                Recommended Dishes
              </h2>
            </div>
            <Link
              href={user ? "/genie" : "/profile"}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#087F5B] hover:underline"
            >
              {user ? "Refine with AI Genie" : "Personalize your taste profile"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-36 animate-pulse rounded-2xl border border-[#E6E8E2] bg-white"
                />
              ))}
            </div>
          ) : recommendations.length === 0 ? (
            <p className="mt-6 rounded-2xl border border-[#E6E8E2] bg-white p-6 text-sm text-[#718078]">
              No matching dishes found for your current filters. Try exploring
              the full restaurant directory.
            </p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recommendations.map(({ restaurant, dish }) => (
                <Link
                  key={dish.id}
                  href={`/restaurants/${restaurant.id}`}
                  className="group flex flex-col justify-between rounded-2xl border border-[#E6E8E2] bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#087F5B]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          dish.veg_type === "veg"
                            ? "bg-[#E8F0E8] text-[#087F5B]"
                            : dish.veg_type === "egg"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-orange-50 text-[#B86314]"
                        }`}
                      >
                        {dish.veg_type.toUpperCase()}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#173D32]">
                        <Star className="h-3.5 w-3.5 fill-[#F49B45] text-[#F49B45]" />
                        {dish.rating.toFixed(1)}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-[#173D32] group-hover:text-[#087F5B]">
                      {dish.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#718078]">
                      {restaurant.name} · {restaurant.city}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-[#E6E8E2] pt-3">
                    <span className="text-sm font-bold text-[#173D32]">
                      ₹{dish.price}
                    </span>
                    <span className="inline-flex items-center gap-2 text-xs text-[#718078]">
                      <Flame className="h-3.5 w-3.5 text-[#F49B45]" />
                      Spice {dish.spice_level}/5 · {dish.prep_minutes}m
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
