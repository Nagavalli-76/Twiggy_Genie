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

const CUISINE_STYLES: Record<
  string,
  { bg: string; badgeBg: string; badgeText: string; iconColor: string }
> = {
  "South Indian": {
    bg: "bg-[#E8F0E8]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#087F5B]",
    iconColor: "text-[#087F5B]",
  },
  "North Indian": {
    bg: "bg-[#FDF3E7]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#B86314]",
    iconColor: "text-[#F49B45]",
  },
  Biryani: {
    bg: "bg-[#FAF0E6]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#9A4E1C]",
    iconColor: "text-[#F49B45]",
  },
  Chinese: {
    bg: "bg-[#EEF3EE]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#173D32]",
    iconColor: "text-[#087F5B]",
  },
  "Street Food": {
    bg: "bg-[#FEF5EC]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#C06818]",
    iconColor: "text-[#F49B45]",
  },
  Healthy: {
    bg: "bg-[#E4F2EC]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#087F5B]",
    iconColor: "text-[#087F5B]",
  },
  Seafood: {
    bg: "bg-[#EBF2F0]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#173D32]",
    iconColor: "text-[#087F5B]",
  },
  Desserts: {
    bg: "bg-[#FDF2EA]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#B86314]",
    iconColor: "text-[#F49B45]",
  },
};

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
  const style = CUISINE_STYLES[cuisine] ?? {
    bg: "bg-[#E8F0E8]",
    badgeBg: "bg-[#FFFFFF]",
    badgeText: "text-[#087F5B]",
    iconColor: "text-[#087F5B]",
  };

  return (
    <div
      className={`relative overflow-hidden ${style.bg} ${
        compact ? "h-32" : "h-40"
      } flex items-center justify-center border-b border-[#E6E8E2]`}
    >
      <div
        aria-hidden="true"
        className="absolute -right-6 -top-6 h-28 w-28 rounded-full border border-[#087F5B]/10 bg-white/40"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-8 -left-6 h-24 w-24 rounded-full border border-[#F49B45]/15 bg-white/30"
      />
      <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E8E2] ${style.iconColor}`}
        >
          <CuisineIcon cuisine={cuisine} className="h-6 w-6" />
        </div>
        {name ? (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${style.badgeBg} ${style.badgeText} border border-[#E6E8E2]`}
          >
            {cuisine}
          </span>
        ) : null}
      </div>
    </div>
  );
}
