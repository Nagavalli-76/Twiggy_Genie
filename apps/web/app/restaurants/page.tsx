"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Filter,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { RestaurantCard } from "@/components/RestaurantCard";
import { api } from "@/lib/api";
import { ALLERGENS, CITIES, CUISINES, type Restaurant } from "@/lib/types";

const PAGE_SIZE = 12;

function RestaurantsContent() {
  const searchParams = useSearchParams();

  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [cuisine, setCuisine] = useState(searchParams.get("cuisine") ?? "");
  const [diet, setDiet] = useState(searchParams.get("diet") ?? "");
  const [excludedAllergens, setExcludedAllergens] = useState<string[]>([]);
  const [priceBand, setPriceBand] = useState<string>("");
  const [openOnly, setOpenOnly] = useState<boolean>(false);
  const [keyword, setKeyword] = useState<string>(searchParams.get("q") ?? "");
  const [page, setPage] = useState(0);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  const fetchRestaurants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const hasDishFilters = Boolean(diet || excludedAllergens.length > 0);
      const res = await api.searchRestaurants({
        city: city || undefined,
        cuisine: cuisine || undefined,
        open: openOnly || undefined,
        price_band: priceBand ? Number.parseInt(priceBand, 10) : undefined,
        limit: hasDishFilters || keyword.trim() ? 120 : PAGE_SIZE,
        offset: hasDishFilters || keyword.trim() ? 0 : page * PAGE_SIZE,
      });

      let filtered = res.items;

      if (keyword.trim()) {
        const q = keyword.trim().toLowerCase();
        filtered = filtered.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.cuisine.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q) ||
            r.city.toLowerCase().includes(q),
        );
      }

      if (hasDishFilters && filtered.length > 0) {
        const menuChecks = await Promise.all(
          filtered.map(async (restaurant) => {
            const menu = await api.getRestaurantMenu(restaurant.id, {
              diet: diet || undefined,
              allergens: excludedAllergens,
            });
            return menu.items.length > 0 ? restaurant : null;
          }),
        );
        filtered = menuChecks.filter((r): r is Restaurant => r !== null);
      }

      if (hasDishFilters || keyword.trim()) {
        setTotal(filtered.length);
        setRestaurants(
          filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
        );
      } else {
        setTotal(res.total);
        setRestaurants(filtered);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load restaurants from backend.",
      );
    } finally {
      setLoading(false);
    }
  }, [city, cuisine, diet, excludedAllergens, priceBand, openOnly, keyword, page]);

  useEffect(() => {
    void fetchRestaurants();
  }, [fetchRestaurants]);

  const toggleAllergen = (allergen: string) => {
    setPage(0);
    setExcludedAllergens((prev) =>
      prev.includes(allergen)
        ? prev.filter((item) => item !== allergen)
        : [...prev, allergen],
    );
  };

  const resetFilters = () => {
    setCity("");
    setCuisine("");
    setDiet("");
    setExcludedAllergens([]);
    setPriceBand("");
    setOpenOnly(false);
    setKeyword("");
    setPage(0);
  };

  const hasActiveFilters = Boolean(
    city ||
      cuisine ||
      diet ||
      excludedAllergens.length > 0 ||
      priceBand ||
      openOnly ||
      keyword.trim(),
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#F07832]">
            Verified Kitchens
          </p>
          <h1 className="font-serif-luxury mt-1.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Discover Restaurants
          </h1>
          <p className="mt-1.5 text-sm text-[#B8B8B8]">
            Filter by city, cuisine, dietary preference, allergens, price band,
            and live open status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#242424] px-4 py-2.5 text-sm font-medium text-white lg:hidden"
        >
          <SlidersHorizontal className="h-4 w-4 text-[#F07832]" />
          {showFilters ? "Hide Filters" : "Show Filters"}
        </button>
      </div>

      {/* Category Quick Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setCuisine("");
            setPage(0);
          }}
          className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
            cuisine === ""
              ? "border-[#F07832] bg-[#F07832] text-white"
              : "border-white/10 bg-[#242424] text-[#B8B8B8] hover:border-[#E8D8BD]/40 hover:text-white"
          }`}
        >
          All Cuisines
        </button>
        {CUISINES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCuisine(c === cuisine ? "" : c);
              setPage(0);
            }}
            className={`rounded-full border px-4 py-1.5 text-xs font-medium transition-colors ${
              cuisine === c
                ? "border-[#F07832] bg-[#F07832] text-white"
                : "border-white/10 bg-[#242424] text-[#B8B8B8] hover:border-[#E8D8BD]/40 hover:text-white"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Search & Filter Panel */}
      <section className="mt-5 rounded-2xl border border-white/[0.08] bg-[#1E1E1E] p-4 sm:p-5 shadow-[0_12px_36px_rgba(0,0,0,0.3)]">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F07832]" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(0);
              }}
              placeholder="Search restaurant name, cuisine, or description..."
              aria-label="Search restaurants"
              className="w-full rounded-xl border border-white/10 bg-[#242424] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-[#B8B8B8]/70 focus:border-[#F07832] focus:outline-none"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#242424] px-4 py-2.5 text-sm font-medium text-white">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => {
                setOpenOnly(e.target.checked);
                setPage(0);
              }}
              className="h-4 w-4 rounded border-white/20 accent-[#F07832]"
            />
            Open now only
          </label>

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#242424] px-4 py-2.5 text-xs font-semibold text-[#E8D8BD] hover:border-[#F07832] hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
              Clear all
            </button>
          ) : null}
        </div>

        <div
          className={`mt-4 space-y-4 border-t border-white/[0.08] pt-4 ${
            showFilters ? "block" : "hidden lg:block"
          }`}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="filter-city"
                className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]"
              >
                City
              </label>
              <select
                id="filter-city"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setPage(0);
                }}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white focus:border-[#F07832] focus:outline-none"
              >
                <option value="">All cities</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-cuisine"
                className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]"
              >
                Cuisine
              </label>
              <select
                id="filter-cuisine"
                value={cuisine}
                onChange={(e) => {
                  setCuisine(e.target.value);
                  setPage(0);
                }}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white focus:border-[#F07832] focus:outline-none"
              >
                <option value="">All cuisines</option>
                {CUISINES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-diet"
                className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]"
              >
                Dietary Option
              </label>
              <select
                id="filter-diet"
                value={diet}
                onChange={(e) => {
                  setDiet(e.target.value);
                  setPage(0);
                }}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white focus:border-[#F07832] focus:outline-none"
              >
                <option value="">Any diet</option>
                <option value="veg">Vegetarian</option>
                <option value="jain">Jain Friendly</option>
                <option value="nonveg">Non-Vegetarian</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-price"
                className="block text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]"
              >
                Max Price Band
              </label>
              <select
                id="filter-price"
                value={priceBand}
                onChange={(e) => {
                  setPriceBand(e.target.value);
                  setPage(0);
                }}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#242424] px-3 py-2 text-sm text-white focus:border-[#F07832] focus:outline-none"
              >
                <option value="">Any price</option>
                <option value="1">₹ (Budget)</option>
                <option value="2">₹₹ (Moderate)</option>
                <option value="3">₹₹₹ (Upscale)</option>
                <option value="4">₹₹₹₹ (Premium)</option>
              </select>
            </div>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#E8D8BD]">
              <Filter className="h-3.5 w-3.5 text-[#F07832]" />
              Exclude Allergens
            </span>
            <div className="mt-2.5 flex flex-wrap gap-2">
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
          </div>
        </div>
      </section>

      {/* Results Header */}
      <div className="mt-6 flex items-center justify-between text-xs font-medium text-[#B8B8B8]">
        <span>
          {loading
            ? "Searching catalogue..."
            : `Showing ${restaurants.length} of ${total} matching restaurants`}
        </span>
        {total > PAGE_SIZE ? (
          <span>
            Page {page + 1} of {totalPages}
          </span>
        ) : null}
      </div>

      {/* Results Grid */}
      {error ? (
        <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3 text-sm text-red-200">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="font-semibold">Unable to load restaurants</p>
              <p className="mt-0.5 text-xs text-red-200/80">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void fetchRestaurants()}
            className="inline-flex items-center gap-2 rounded-xl border border-red-400/30 bg-[#1E1E1E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#242424]"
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
              className="h-80 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]"
            />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-white/[0.08] bg-[#242424] p-12 text-center">
          <p className="font-serif-luxury text-xl font-semibold text-white">
            No restaurants match these filters
          </p>
          <p className="mt-1.5 text-sm text-[#B8B8B8]">
            Try broadening your city, price band, or allergen exclusions.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#F07832] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#D96522]"
          >
            Reset all filters
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>

          {totalPages > 1 ? (
            <div className="mt-10 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="rounded-xl border border-white/10 bg-[#242424] px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-[#F07832] disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-sm font-medium text-[#B8B8B8]">
                {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-xl border border-white/10 bg-[#242424] px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-[#F07832] disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function RestaurantsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-[#242424]" />
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-80 animate-pulse rounded-2xl border border-white/[0.08] bg-[#242424]"
              />
            ))}
          </div>
        </div>
      }
    >
      <RestaurantsContent />
    </Suspense>
  );
}
