"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  AlertTriangle,
  PackageX,
  CheckCircle2,
  Clock,
  Loader2,
  ArrowRight,
  Tag,
  Trash2,
  Pencil,
} from "lucide-react";
import { formatDisplayPrice, type CurrencyCode } from "@/lib/currency";
import { getCategoryDefaultImage } from "@/lib/marketplace";
import { CreateListingModal } from "./CreateListingModal";
import { ListingPhoto, SellerAvatar } from "./DeviceIllustration";

export interface ListingDetailDTO {
  id: string;
  name: string;
  listingTitle: string;
  category: string;
  condition: string;
  description: string;
  persona: string;
  askingPricePkr: number;
  displayPrices: Partial<Record<CurrencyCode, number>>;
  defects: string[];
  missingAccessories: string[];
  imageUrls: string[];
  sellerName: string;
  deviceSpecs: string;
  sellerBio: string;
  isCustom?: boolean;
  isOwner?: boolean;
}

export function ListingDetailClient({
  listing,
  currency,
  isAuthenticated,
  isEmailVerified,
}: {
  listing: ListingDetailDTO;
  currency: CurrencyCode;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
}) {
  const router = useRouter();
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [timedChallenge, setTimedChallenge] = useState(false);
  const [starting, setStarting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDeleteListing() {
    setError(null);
    setDeleting(true);
    try {
      const res = await fetch(`/api/listings/${listing.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error || "Could not delete custom listing.");
        setDeleting(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error deleting listing. Please try again.");
      setDeleting(false);
    }
  }

  const photos =
    listing.imageUrls.length > 0
      ? listing.imageUrls
      : [getCategoryDefaultImage(listing.category)];

  const mainPhoto = photos[activePhotoIndex] ?? photos[0];
  const formattedPrice = formatDisplayPrice(
    listing.askingPricePkr,
    currency,
    listing.displayPrices
  );
  const hasAnyFlaw =
    listing.defects.length > 0 || listing.missingAccessories.length > 0;

  async function handleStartNegotiation() {
    setError(null);
    if (!isAuthenticated) {
      router.push(`/auth?scenario=${encodeURIComponent(listing.id)}`);
      return;
    }
    if (!isEmailVerified) {
      router.push(`/auth?verify=1&scenario=${encodeURIComponent(listing.id)}`);
      return;
    }

    setStarting(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: listing.id,
          timedChallenge,
        }),
      });

      if (res.status === 401) {
        router.push(`/auth?scenario=${encodeURIComponent(listing.id)}`);
        return;
      }
      if (res.status === 403) {
        router.push(`/auth?verify=1&scenario=${encodeURIComponent(listing.id)}`);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start negotiation session.");
        return;
      }

      router.push(`/negotiate/${data.session.id}`);
    } catch {
      setError("Network error starting negotiation. Please try again.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-6 md:py-8 flex flex-col gap-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-label text-label-md text-[#4B5563] hover:text-[#111827] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Marketplace</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Multi-Photo Gallery & Description + Flaws */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-sm">
            <div className="aspect-[4/3] w-full bg-[#F3F4F6] border-b border-[#E5E7EB] overflow-hidden">
              <ListingPhoto src={mainPhoto} alt={listing.listingTitle} />
            </div>

            <div className="p-3 bg-[#F9FAFB] flex items-center gap-2.5 overflow-x-auto">
              {photos.map((url, idx) => {
                const isActive = idx === activePhotoIndex;
                return (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    aria-label={`View photo ${idx + 1} of ${listing.listingTitle}`}
                    className={`w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 transition-colors ${
                      isActive
                        ? "border-[#F97316]"
                        : "border-[#E5E7EB] hover:border-[#9CA3AF]"
                    }`}
                  >
                    <ListingPhoto src={url} alt={listing.listingTitle} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Description Card */}
          <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col gap-3 shadow-sm">
            <h2 className="font-headline text-headline-sm text-[#111827]">
              Item Overview
            </h2>
            <p className="font-body text-body-md text-[#4B5563] leading-relaxed">
              {listing.description}
            </p>
            <div className="pt-2 border-t border-[#F3F4F6] flex flex-wrap gap-2 text-body-sm text-[#4B5563]">
              <span className="font-semibold text-[#111827]">Specs:</span>
              <span>{listing.deviceSpecs}</span>
            </div>
          </section>

          {/* Reported Condition & Known Flaws Card */}
          <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col gap-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-headline text-headline-sm text-[#111827]">
                Reported Condition &amp; Known Flaws
              </h2>
              <span className="bg-[#ECFDF5] text-[#059669] px-2.5 py-0.5 rounded-full font-label text-label-sm">
                Citable in Negotiation
              </span>
            </div>

            {!hasAnyFlaw ? (
              <div className="flex items-center gap-2 text-[#059669] bg-[#ECFDF5] border border-[#A7F3D0] rounded-lg px-4 py-3 font-body text-body-md">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>No reported defects or missing accessories.</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-4 flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 font-label text-label-md text-[#92400E]">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Reported Defects</span>
                  </div>
                  {listing.defects.length === 0 ? (
                    <p className="font-body text-body-sm text-[#6B7280]">
                      None reported.
                    </p>
                  ) : (
                    <ul className="list-disc pl-5 flex flex-col gap-1 font-body text-body-sm text-[#78350F]">
                      {listing.defects.map((defect) => (
                        <li key={defect}>{defect}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-4 flex flex-col gap-2">
                  <div className="flex items-center gap-1.5 font-label text-label-md text-[#111827]">
                    <PackageX className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
                    <span>Missing Accessories</span>
                  </div>
                  {listing.missingAccessories.length === 0 ? (
                    <p className="font-body text-body-sm text-[#6B7280]">
                      All standard accessories included.
                    </p>
                  ) : (
                    <ul className="list-disc pl-5 flex flex-col gap-1 font-body text-body-sm text-[#4B5563]">
                      {listing.missingAccessories.map((acc) => (
                        <li key={acc}>{acc}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Price, Seller Card, Timed Challenge Toggle & Start CTA */}
        <aside className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-24">
          <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col gap-5 shadow-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 bg-[#F3F4F6] text-[#4B5563] px-2.5 py-1 rounded-full font-label text-label-sm">
                <Tag className="w-3 h-3" aria-hidden="true" />
                {listing.category}
              </span>
              <span className="inline-flex items-center bg-[#ECFDF5] text-[#059669] px-2.5 py-1 rounded-full font-label text-label-sm">
                {listing.condition}
              </span>
              {listing.isCustom && (
                <span className="inline-flex items-center bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] px-2.5 py-1 rounded-full font-label text-label-sm">
                  Custom
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <h1 className="font-headline text-headline-md md:text-headline-lg text-[#111827]">
                {listing.listingTitle}
              </h1>
              <div className="flex items-baseline gap-2 pt-1">
                <span className="font-mono text-[32px] leading-[38px] font-bold text-[#111827] tabular-nums">
                  {formattedPrice}
                </span>
                <span className="font-body text-body-sm text-[#6B7280]">
                  Asking price ({currency})
                </span>
              </div>
            </div>

            {/* Seller Card */}
            <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-4 flex items-center gap-3.5">
              <SellerAvatar
                sellerName={listing.sellerName}
                scenarioId={listing.id}
                size="lg"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-title text-title-md text-[#111827]">
                    {listing.sellerName}
                  </span>
                  <span className="bg-white text-[#4B5563] border border-[#E5E7EB] px-2 py-0.5 rounded-full font-label text-label-sm">
                    {listing.persona}
                  </span>
                </div>
                <p className="font-body text-body-sm text-[#6B7280] mt-0.5">
                  {listing.sellerBio}
                </p>
              </div>
            </div>

            {/* Opt-In Timed Challenge Mode Toggle */}
            <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-4 flex flex-col gap-2">
              <label className="flex items-start justify-between gap-3 cursor-pointer">
                <div className="flex items-start gap-2.5">
                  <Clock
                    className="w-4 h-4 text-[#F97316] mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-label text-label-md text-[#111827] block">
                      Timed Challenge Mode
                    </span>
                    <span className="font-body text-body-sm text-[#6B7280]">
                      Standard negotiations are untimed. Enable this to activate the 4-minute session clock and 45s turn-speed pressure.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={timedChallenge}
                  onChange={(e) => setTimedChallenge(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[#D1D5DB] text-[#F97316] focus:ring-[#F97316] cursor-pointer"
                />
              </label>
            </div>

            {error && (
              <div
                role="alert"
                className="bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-lg px-4 py-2.5 font-body text-body-sm"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleStartNegotiation}
              disabled={starting || deleting}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white px-6 py-3 rounded-lg font-label text-label-lg transition-colors shadow-sm disabled:opacity-60"
            >
              {starting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Starting Negotiation...</span>
                </>
              ) : (
                <>
                  <span>Start Negotiation</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>

            {listing.isCustom && listing.isOwner && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowEditModal(true)}
                  disabled={deleting || starting}
                  className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] px-4 py-2.5 rounded-lg font-label text-label-md transition-colors disabled:opacity-60"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                  <span>Edit Listing</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteListing}
                  disabled={deleting || starting}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] px-4 py-2.5 rounded-lg font-label text-label-md transition-colors disabled:opacity-60"
                >
                  {deleting ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{deleting ? "Deleting..." : "Delete"}</span>
                </button>
              </div>
            )}
          </section>
        </aside>
      </div>

      {showEditModal && (
        <CreateListingModal
          currency={currency}
          initialListing={listing}
          onClose={() => setShowEditModal(false)}
          onSaved={() => {
            setActivePhotoIndex(0);
            router.refresh();
          }}
        />
      )}
    </main>
  );
}
