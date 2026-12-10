"use client";

import React, { useEffect, useState } from "react";
import { Package } from "lucide-react";

export function ListingPhoto({
  src,
  alt,
  className = "w-full h-full object-cover",
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className="w-full h-full bg-[#F3F4F6] flex flex-col items-center justify-center gap-2 p-4 text-center"
        role="img"
        aria-label={alt}
      >
        <Package className="w-10 h-10 text-[#9CA3AF]" aria-hidden="true" />
        <span className="font-label text-label-md text-[#4B5563] line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function DeviceIllustration({
  scenarioId,
  imageUrl,
  title,
  compact = false,
}: {
  scenarioId: string;
  imageUrl?: string | null;
  title?: string;
  compact?: boolean;
}) {
  const resolvedSrc = imageUrl || `/images/listings/${scenarioId}.svg`;
  const resolvedAlt = title || "Marketplace listing";

  if (compact) {
    return (
      <div className="w-14 h-11 rounded-md bg-[#F3F4F6] border border-[#E5E7EB] overflow-hidden shrink-0">
        <ListingPhoto src={resolvedSrc} alt={resolvedAlt} />
      </div>
    );
  }

  return (
    <div className="aspect-[4/3] w-full bg-[#F3F4F6] border-b border-[#E5E7EB] overflow-hidden">
      <ListingPhoto src={resolvedSrc} alt={resolvedAlt} />
    </div>
  );
}

export function SellerAvatar({
  sellerName,
  scenarioId,
  size = "md",
  showActiveDot = false,
}: {
  sellerName: string;
  scenarioId: string;
  size?: "sm" | "md" | "lg";
  showActiveDot?: boolean;
}) {
  const initials = sellerName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const colorClasses =
    scenarioId === "urgent-student"
      ? "bg-[#FFF7ED] text-[#C2410C] border-[#FDBA74]"
      : scenarioId === "stubborn-shopkeeper"
      ? "bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]"
      : "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]";

  const sizeClasses =
    size === "sm"
      ? "w-8 h-8 text-label-sm"
      : size === "lg"
      ? "w-12 h-12 text-label-lg"
      : "w-10 h-10 text-label-md";

  return (
    <div className="relative shrink-0">
      <div
        className={`${sizeClasses} ${colorClasses} rounded-full border flex items-center justify-center font-mono font-semibold`}
        aria-hidden="true"
      >
        {initials}
      </div>
      {showActiveDot && (
        <span
          role="status"
          aria-label="Seller active"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#059669] border-2 border-white"
        />
      )}
    </div>
  );
}
