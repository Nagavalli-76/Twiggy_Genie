import Link from "next/link";
import { ArrowRight, Clock, MapPin, Star } from "lucide-react";
import type { Restaurant } from "@/lib/types";
import { CuisineVisual } from "./CuisineVisual";

export function formatPriceBand(band: number): string {
  const clamped = Math.max(1, Math.min(4, Math.round(band || 1)));
  return "₹".repeat(clamped);
}

export function RestaurantCard({ restaurant }: { restaurant: Restaurant }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6E8E2] bg-white shadow-[0_2px_10px_rgba(23,61,50,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#087F5B]/30 hover:shadow-[0_10px_28px_rgba(23,61,50,0.08)]">
      <div className="relative">
        <CuisineVisual cuisine={restaurant.cuisine} name={restaurant.name} />
        <div className="absolute left-3 top-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium shadow-sm ${
              restaurant.is_open
                ? "bg-white text-[#087F5B] ring-1 ring-[#087F5B]/20"
                : "bg-white/95 text-[#718078] ring-1 ring-[#E6E8E2]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                restaurant.is_open ? "bg-[#087F5B]" : "bg-[#718078]"
              }`}
            />
            {restaurant.is_open ? "Open now" : "Closed"}
          </span>
        </div>
        <div className="absolute right-3 top-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#173D32] shadow-sm ring-1 ring-[#E6E8E2]">
            <Star className="h-3.5 w-3.5 fill-[#F49B45] text-[#F49B45]" />
            {restaurant.rating.toFixed(1)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold tracking-tight text-[#173D32] group-hover:text-[#087F5B] transition-colors">
            {restaurant.name}
          </h3>
          <span
            className="shrink-0 rounded-md bg-[#F8F7F2] px-2 py-0.5 text-xs font-semibold text-[#173D32] border border-[#E6E8E2]"
            title={`Price band ${restaurant.price_band} of 4`}
          >
            {formatPriceBand(restaurant.price_band)}
          </span>
        </div>

        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#718078]">
          {restaurant.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#718078]">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-[#087F5B]" />
            {restaurant.city}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#718078]" />
            {restaurant.open_hours}
          </span>
        </div>

        <div className="mt-5 pt-4 border-t border-[#E6E8E2]">
          <Link
            href={`/restaurants/${restaurant.id}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E8F0E8] px-4 py-2.5 text-sm font-semibold text-[#173D32] transition-colors hover:bg-[#087F5B] hover:text-white"
          >
            View Menu
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
