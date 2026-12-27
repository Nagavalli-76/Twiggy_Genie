import {
  CakeSlice,
  ChefHat,
  Flame,
  Fish,
  Leaf,
  Salad,
  Soup,
  Utensils,
} from "lucide-react";
import { getCuisineImage } from "@/lib/food-images";
import { FoodImage } from "./FoodImage";

export function CuisineIcon({
  cuisine,
  className = "h-5 w-5",
}: {
  cuisine: string;
  className?: string;
}) {
  switch (cuisine) {
    case "South Indian":
      return <Leaf className={className} />;
    case "North Indian":
      return <ChefHat className={className} />;
    case "Biryani":
      return <Flame className={className} />;
    case "Chinese":
      return <Soup className={className} />;
    case "Street Food":
      return <Utensils className={className} />;
    case "Healthy":
      return <Salad className={className} />;
    case "Seafood":
      return <Fish className={className} />;
    case "Desserts":
      return <CakeSlice className={className} />;
    default:
      return <Utensils className={className} />;
  }
}

export function CuisineVisual({
  cuisine,
  name,
  compact = false,
}: {
  cuisine: string;
  name?: string;
  compact?: boolean;
}) {
  const imageMeta = getCuisineImage(cuisine);

  return (
    <div
      className={`relative overflow-hidden bg-[#1E1E1E] ${
        compact ? "h-56 sm:h-72" : "h-48"
      }`}
    >
      <FoodImage
        src={imageMeta.src}
        alt={imageMeta.alt}
        fallbackLabel={cuisine}
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#151515] via-[#151515]/30 to-transparent"
      />
      {name ? (
        <div className="absolute bottom-3 left-3 z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#151515]/80 px-2.5 py-1 text-[11px] font-medium text-[#E8D8BD] backdrop-blur-md">
            <CuisineIcon cuisine={cuisine} className="h-3 w-3 text-[#F07832]" />
            {cuisine}
          </span>
        </div>
      ) : null}
    </div>
  );
}
