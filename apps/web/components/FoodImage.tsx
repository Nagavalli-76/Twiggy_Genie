"use client";

import { useState } from "react";
import { Utensils } from "lucide-react";

interface FoodImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function FoodImage({
  src,
  alt,
  className = "h-full w-full object-cover",
  fallbackLabel,
}: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-[#1E1E1E] text-[#E8D8BD]/70 ${className}`}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#242424]">
          <Utensils className="h-5 w-5 text-[#F07832]" />
        </div>
        {fallbackLabel ? (
          <span className="px-2 text-center text-[11px] font-medium tracking-wide text-[#B8B8B8]">
            {fallbackLabel}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
