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
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#242424] shadow-[0_8px_28px_rgba(0,0,0,0.35)] transition-all duration-300 hover:-translate-y-1 hover:border-[#F07832]/40 hover:shadow-[0_14px_36px_rgba(0,0,0,0.5)]">
      <div className="relative">
        <CuisineVisual cuisine={restaurant.cuisine} name={restaurant.name} />
        <div className="absolute left-3 top-3 z-10">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium backdrop-blur-md ${
              restaurant.is_open
                ? "border border-emerald-400/30 bg-[#151515]/80 text-emerald-300"
                : "border border-white/10 bg-[#151515]/85 text-[#B8B8B8]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                restaurant.is_open ? "bg-emerald-400" : "bg-[#B8B8B8]"
              }`}
            />
            {restaurant.is_open ? "Open now" : "Closed"}
          </span>
        </div>
        <div className="absolute right-3 top-3 z-10">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-[#151515]/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
            <Star className="h-3.5 w-3.5 fill-[#F07832] text-[#F07832]" />
            {restaurant.rating.toFixed(1)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-serif-luxury text-lg font-semibold tracking-tight text-white transition-colors group-hover:text-[#E8D8BD]">
            {restaurant.name}
          </h3>
          <span
            className="shrink-0 rounded-md border border-white/10 bg-[#1E1E1E] px-2 py-0.5 text-xs font-semibold text-[#E8D8BD]"
            title={`Price band ${restaurant.price_band} of 4`}
          >
            {formatPriceBand(restaurant.price_band)}
          </span>
        </div>

        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#B8B8B8]">
          {restaurant.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#B8B8B8]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#F07832]" />
            {restaurant.city}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#E8D8BD]/75" />
            {restaurant.open_hours}
          </span>
        </div>

        <div className="mt-5 border-t border-white/[0.08] pt-4">
          <Link
            href={`/restaurants/${restaurant.id}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#1E1E1E] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-all duration-200 hover:border-[#F07832] hover:bg-[#F07832] hover:text-white"
          >
            Explore Menu
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
