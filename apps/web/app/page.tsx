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
  TrendingUp,
} from "lucide-react";
import { CuisineIcon } from "@/components/CuisineVisual";
import { FoodImage } from "@/components/FoodImage";
import { RestaurantCard } from "@/components/RestaurantCard";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { getCuisineImage, getDishImage } from "@/lib/food-images";
import { CITIES, CUISINES, type Dish, type Restaurant } from "@/lib/types";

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
  const [trendingDishes, setTrendingDishes] = useState<DishPick[]>([]);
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

      // Fetch menus from top 4 open restaurants to build real trending & recommended dish picks
      const topRestaurants = res.items.slice(0, 4);
      const menuResponses = await Promise.all(
        topRestaurants.map(async (restaurant) => {
          const menu = await api.getRestaurantMenu(restaurant.id, {
            diet: activeDiet,
            allergens: activeAllergens,
          });
          return menu.items.map((dish) => ({ restaurant, dish }));
        }),
      );

      const sorted = menuResponses
        .flat()
        .sort(
          (a, b) =>
            b.dish.rating - a.dish.rating ||
            b.restaurant.rating - a.restaurant.rating,
        );

      setTrendingDishes(sorted.slice(0, 4));
      setRecommendations(sorted.slice(0, 6));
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
      router.push("/restaurants");
      return;
    }
    router.push(`/restaurants?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="space-y-20 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/[0.08] bg-[#151515]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#E8D8BD]/25 bg-[#1E1E1E] px-4 py-1.5 text-xs font-medium tracking-wide text-[#E8D8BD]">
              <Sparkles className="h-3.5 w-3.5 text-[#F07832]" />
              Curated Dining &amp; Culinary Discovery
            </span>

            <h1 className="font-serif-luxury mt-6 text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[56px] lg:leading-[1.08]">
              Good Food. Great Moments.{" "}
              <span className="text-[#F07832]">Delivered.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#B8B8B8] sm:text-lg">
              Discover extraordinary flavours and your next favourite meal with
              Twiggy Genie.
            </p>

            {/* Restaurant & Food Search */}
            <form onSubmit={handleSearch} className="mt-8">
              <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-[#1E1E1E] p-2 shadow-[0_16px_44px_rgba(0,0,0,0.45)] sm:flex-row sm:items-center">
                <div className="flex flex-1 items-center gap-3 px-3">
                  <Search className="h-5 w-5 shrink-0 text-[#F07832]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search restaurants, biryani, dosa, paneer..."
                    aria-label="Search restaurants and food"
                    className="w-full bg-transparent py-2.5 text-sm text-white placeholder:text-[#B8B8B8]/70 focus:outline-none sm:text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F07832] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#D96522]"
                >
                  Search
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>

            {/* Primary CTA Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/restaurants"
                className="inline-flex items-center gap-2 rounded-xl bg-[#F07832] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#D96522]"
              >
                Explore Restaurants
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/genie"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E8D8BD]/30 bg-[#1E1E1E] px-6 py-3 text-sm font-semibold text-[#E8D8BD] transition-colors hover:border-[#F07832] hover:text-white"
              >
                <Sparkles className="h-4 w-4 text-[#F07832]" />
                Ask Twiggy Genie
              </Link>
            </div>

            {/* Trust Signals */}
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs font-medium text-[#B8B8B8]">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#F07832]" />
                120 verified kitchens
              </span>
              <span className="inline-flex items-center gap-2">
                <Compass className="h-4 w-4 text-[#E8D8BD]" />
                6 culinary cities
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#F07832]" />
                Confirmed checkout quotes
              </span>
            </div>
          </div>

          {/* Right Large Premium Food Photograph */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#242424] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
              <div className="aspect-[4/4.3] w-full">
                <FoodImage
                  src="/images/hero-feast.webp"
                  alt="Dark luxury Indian culinary spread with biryani, paneer, dosa, and artisan breads"
                  fallbackLabel="Twiggy Genie Culinary Feast"
                  className="h-full w-full object-cover"
                />
              </div>
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#151515] via-[#151515]/20 to-transparent"
              />
              <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-white/10 bg-[#151515]/85 p-4 backdrop-blur-md">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#E8D8BD]">
                      Chef&apos;s Table Selection
                    </p>
                    <p className="font-serif-luxury mt-0.5 text-base font-semibold text-white">
                      Handpicked Flavours Across India
                    </p>
                  </div>
                  <Link
                    href="/restaurants"
                    className="shrink-0 rounded-xl bg-[#F07832] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#D96522]"
                  >
                    Order Now
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Explore Popular Cuisines */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F07832]">
              Explore by Craft
            </p>
            <h2 className="font-serif-luxury mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Explore Popular Cuisines
            </h2>
          </div>
          <Link
            href="/restaurants"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E8D8BD] transition-colors hover:text-[#F07832]"
          >
            All restaurants
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          {CUISINES.map((cuisine) => {
            const img = getCuisineImage(cuisine);
            return (
              <Link
                key={cuisine}
                href={`/restaurants?cuisine=${encodeURIComponent(cuisine)}`}
                className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#242424] transition-all duration-300 hover:-translate-y-1 hover:border-[#F07832]/50"
              >
                <div className="relative h-24 w-full overflow-hidden bg-[#1E1E1E]">
                  <FoodImage
                    src={img.src}
                    alt={img.alt}
                    fallbackLabel={cuisine}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#242424] via-transparent to-transparent" />
                </div>
                <div className="flex flex-col items-center gap-1.5 px-2 pb-3.5 pt-1 text-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1E1E1E] text-[#F07832]">
                    <CuisineIcon cuisine={cuisine} className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-medium text-white group-hover:text-[#E8D8BD]">
                    {cuisine}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Trending Dishes */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#F07832]">
              <TrendingUp className="h-3.5 w-3.5" />
              Most Ordered Tonight
            </p>
            <h2 className="font-serif-luxury mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Trending Dishes
            </h2>
          </div>
          <Link
            href="/restaurants"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E8D8BD] transition-colors hover:text-[#F07832]"
          >
            Browse menus
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-72 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]"
              />
            ))}
          </div>
        ) : trendingDishes.length > 0 ? (
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {trendingDishes.map(({ restaurant, dish }) => {
              const dishImg = getDishImage(dish.name, restaurant.cuisine);
              return (
                <Link
                  key={`trend-${dish.id}`}
                  href={`/restaurants/${restaurant.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#242424] shadow-[0_8px_24px_rgba(0,0,0,0.3)] transition-all duration-300 hover:-translate-y-1 hover:border-[#F07832]/45"
                >
                  <div className="relative h-44 w-full overflow-hidden bg-[#1E1E1E]">
                    <FoodImage
                      src={dishImg.src}
                      alt={dishImg.alt}
                      fallbackLabel={dish.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#242424] via-transparent to-transparent" />
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#151515]/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
                      <Star className="h-3.5 w-3.5 fill-[#F07832] text-[#F07832]" />
                      {dish.rating.toFixed(1)}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E8D8BD]">
                        {dishImg.category}
                      </span>
                      <h3 className="font-serif-luxury mt-1 text-base font-semibold text-white group-hover:text-[#F07832] transition-colors">
                        {dish.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#B8B8B8]">
                        {restaurant.name} · {restaurant.city}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-3">
                      <span className="text-base font-bold text-white">
                        ₹{dish.price}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-[#B8B8B8]">
                        <Clock className="h-3.5 w-3.5 text-[#F07832]" />
                        {dish.prep_minutes}m
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* Featured Restaurants */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F07832]">
              {activeCity ? `Open in ${activeCity}` : "Featured Open Kitchens"}
            </p>
            <h2 className="font-serif-luxury mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Featured Restaurants
            </h2>
          </div>
          <Link
            href="/restaurants"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#1E1E1E] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#E8D8BD] transition-colors hover:border-[#F07832] hover:text-white"
          >
            Explore Full Directory
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {error ? (
          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 text-sm text-red-200">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
              <div>
                <p className="font-semibold">Could not load restaurants</p>
                <p className="mt-0.5 text-xs text-red-200/80">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadHomeData()}
              className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 bg-[#1E1E1E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#242424]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]"
              />
            ))}
          </div>
        ) : (
          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        )}
      </section>

      {/* Promotional Spotlight: AI Culinary Concierge */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-[#E8D8BD]/20 bg-[#1E1E1E] shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
          <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#F07832]/35 bg-[#242424] px-3 py-1 text-xs font-semibold text-[#F07832]">
                <Sparkles className="h-3.5 w-3.5" />
                Twiggy Genie Concierge
              </span>
              <h2 className="font-serif-luxury mt-4 text-2xl font-semibold text-white sm:text-3xl">
                Not sure what to order tonight? Let Genie curate your table.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#B8B8B8]">
                Filter by city, dietary preference, allergen exclusions, or
                budget in seconds. Every suggestion is grounded in our verified
                kitchens and real-time cart &amp; quote workflow.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {EXAMPLE_PROMPTS.map((prompt) => (
                  <Link
                    key={prompt}
                    href={`/genie?q=${encodeURIComponent(prompt)}`}
                    className="rounded-full border border-white/10 bg-[#242424] px-3.5 py-1.5 text-xs font-medium text-[#E8D8BD] transition-colors hover:border-[#F07832] hover:text-white"
                  >
                    {prompt}
                  </Link>
                ))}
              </div>
              <div className="mt-6">
                <Link
                  href="/genie"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F07832] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#D96522]"
                >
                  Open Genie Assistant
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="grid grid-cols-2 gap-3">
                {CITIES.map((cityName) => (
                  <Link
                    key={cityName}
                    href={`/restaurants?city=${encodeURIComponent(cityName)}`}
                    className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#242424] px-4 py-3.5 text-sm font-medium text-white transition-all hover:border-[#F07832]/50 hover:text-[#E8D8BD]"
                  >
                    <span>{cityName}</span>
                    <ArrowRight className="h-4 w-4 text-[#F07832]" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recommended Dishes */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-white/[0.08] bg-[#1E1E1E] p-6 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F07832]">
                {user
                  ? `Tailored for ${user.profile.city || "your city"} · ${
                      user.profile.diet || "all"
                    }`
                  : "Top Rated Dishes Right Now"}
              </p>
              <h2 className="font-serif-luxury mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Recommended Dishes
              </h2>
            </div>
            <Link
              href={user ? "/genie" : "/profile"}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E8D8BD] transition-colors hover:text-[#F07832]"
            >
              {user ? "Refine with Genie" : "Personalize your taste profile"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]"
                />
              ))}
            </div>
          ) : recommendations.length === 0 ? (
            <p className="mt-7 rounded-2xl border border-white/[0.08] bg-[#242424] p-6 text-sm text-[#B8B8B8]">
              No matching dishes found for your current filters. Try exploring
              the full restaurant directory.
            </p>
          ) : (
            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {recommendations.map(({ restaurant, dish }) => {
                const dishImg = getDishImage(dish.name, restaurant.cuisine);
                return (
                  <Link
                    key={dish.id}
                    href={`/restaurants/${restaurant.id}`}
                    className="group flex gap-4 rounded-2xl border border-white/[0.08] bg-[#242424] p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#F07832]/45"
                  >
                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#151515]">
                      <FoodImage
                        src={dishImg.src}
                        alt={dishImg.alt}
                        fallbackLabel={dish.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>

                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                              dish.veg_type === "veg"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : dish.veg_type === "egg"
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-[#F07832]/15 text-[#F07832]"
                            }`}
                          >
                            {dish.veg_type}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-white">
                            <Star className="h-3.5 w-3.5 fill-[#F07832] text-[#F07832]" />
                            {dish.rating.toFixed(1)}
                          </span>
                        </div>
                        <h3 className="mt-2 truncate text-sm font-semibold text-white group-hover:text-[#E8D8BD]">
                          {dish.name}
                        </h3>
                        <p className="mt-0.5 truncate text-xs text-[#B8B8B8]">
                          {restaurant.name} · {restaurant.city}
                        </p>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-white/[0.08] pt-2.5">
                        <span className="text-sm font-bold text-white">
                          ₹{dish.price}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#B8B8B8]">
                          <Flame className="h-3.5 w-3.5 text-[#F07832]" />
                          Spice {dish.spice_level}/5 · {dish.prep_minutes}m
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
