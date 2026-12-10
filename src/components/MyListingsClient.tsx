"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  Loader2,
  Layers,
  Tag,
  AlertCircle,
} from "lucide-react";
import { formatDisplayPrice, type CurrencyCode } from "@/lib/currency";
import { getCategoryDefaultImage } from "@/lib/marketplace";
import {
  CreateListingModal,
  type EditableListing,
} from "./CreateListingModal";
import { ListingPhoto } from "./DeviceIllustration";

export interface CustomListingDTO extends EditableListing {
  name: string;
  sellerName: string;
  createdAt: string;
}

export function MyListingsClient({
  listings,
  currency,
}: {
  listings: CustomListingDTO[];
  currency: CurrencyCode;
}) {
  const router = useRouter();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingListing, setEditingListing] = useState<EditableListing | null>(
    null
  );
  const [negotiatingId, setNegotiatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleNegotiate(listingId: string) {
    setError(null);
    setNegotiatingId(listingId);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioId: listingId, timedChallenge: false }),
      });

      if (res.status === 401) {
        router.push(`/auth?scenario=${encodeURIComponent(listingId)}`);
        return;
      }
      if (res.status === 403) {
        router.push(`/auth?verify=1&scenario=${encodeURIComponent(listingId)}`);
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not start negotiation session.");
        return;
      }

      router.push(`/negotiate/${data.session.id}`);
    } catch {
      setError("Network error starting negotiation session.");
    } finally {
      setNegotiatingId(null);
    }
  }

  async function handleDelete(listingId: string) {
    setError(null);
    setDeletingId(listingId);
    try {
      const res = await fetch(`/api/listings/${listingId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.error || "Could not delete custom listing.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error deleting custom listing.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-8 flex flex-col gap-6">
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex flex-col gap-1">
          <div className="inline-flex items-center gap-1.5 text-[#EA580C] font-label text-label-sm">
            <Layers className="w-4 h-4" aria-hidden="true" />
            <span>Custom Practice Inventory · {currency}</span>
          </div>
          <h1 className="font-headline text-headline-md text-[#111827]">
            My Listings
          </h1>
          <p className="font-body text-body-md text-[#4B5563]">
            Manage your custom listings, upload photos, adjust seller types, or start negotiating anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white px-4 py-2.5 rounded-lg font-label text-label-md transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>List Custom Item</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-lg px-4 py-3 font-body text-body-md flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {listings.length === 0 ? (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-10 text-center flex flex-col items-center gap-4 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#FFF7ED] border border-[#FDBA74] text-[#EA580C] flex items-center justify-center">
            <Layers className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 max-w-md">
            <h2 className="font-headline text-headline-sm text-[#111827]">
              No custom listings yet
            </h2>
            <p className="font-body text-body-md text-[#4B5563]">
              Upload photos of any item you want to practice buying, pick a seller type, and negotiate with a realistic hidden floor price.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center justify-center gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white px-5 py-2.5 rounded-lg font-label text-label-md transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>+ Create Your First Listing</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => {
            const primaryImage =
              item.imageUrls[0] || getCategoryDefaultImage(item.category);
            const displayPrice = formatDisplayPrice(
              item.askingPricePkr,
              currency,
              item.displayPrices
            );
            const totalFlaws =
              item.defects.length + item.missingAccessories.length;

            return (
              <article
                key={item.id}
                className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition-shadow"
              >
                <div>
                  <Link
                    href={`/listing/${item.id}`}
                    className="block relative aspect-[4/3] w-full bg-[#F3F4F6] border-b border-[#E5E7EB] overflow-hidden"
                  >
                    <ListingPhoto
                      src={primaryImage}
                      alt={item.listingTitle}
                    />
                    <span className="absolute top-2.5 left-2.5 bg-[#EFF6FF]/95 text-[#1D4ED8] border border-[#BFDBFE] px-2.5 py-0.5 rounded-full font-label text-label-sm">
                      Custom
                    </span>
                  </Link>

                  <div className="p-4 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 bg-[#F3F4F6] text-[#4B5563] px-2.5 py-0.5 rounded-full font-label text-label-sm">
                        <Tag className="w-3 h-3" aria-hidden="true" />
                        {item.category}
                      </span>
                      <span className="bg-[#ECFDF5] text-[#059669] px-2.5 py-0.5 rounded-full font-label text-label-sm">
                        {item.condition}
                      </span>
                    </div>

                    <Link
                      href={`/listing/${item.id}`}
                      className="font-headline text-headline-sm text-[#111827] hover:text-[#F97316] transition-colors line-clamp-1"
                    >
                      {item.listingTitle}
                    </Link>

                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[22px] leading-[28px] font-bold text-[#111827] tabular-nums">
                        {displayPrice}
                      </span>
                      <span className="font-label text-label-sm text-[#6B7280]">
                        {totalFlaws === 0
                          ? "No reported flaws"
                          : `${totalFlaws} reported ${
                              totalFlaws === 1 ? "flaw" : "flaws"
                            }`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-body-sm text-[#4B5563] pt-1 border-t border-[#F3F4F6]">
                      <span className="font-medium text-[#111827]">
                        {item.persona}
                      </span>
                      <span>
                        {item.imageUrls.length}{" "}
                        {item.imageUrls.length === 1 ? "photo" : "photos"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 pt-0 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleNegotiate(item.id)}
                    disabled={
                      negotiatingId === item.id || deletingId === item.id
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white px-3 py-2 rounded-lg font-label text-label-md transition-colors disabled:opacity-60"
                  >
                    {negotiatingId === item.id ? (
                      <>
                        <Loader2
                          className="w-3.5 h-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Starting...</span>
                      </>
                    ) : (
                      <>
                        <span>Negotiate</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingListing(item)}
                    disabled={deletingId === item.id}
                    aria-label={`Edit ${item.listingTitle}`}
                    className="inline-flex items-center justify-center gap-1 bg-white hover:bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] px-3 py-2 rounded-lg font-label text-label-sm transition-colors disabled:opacity-60"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    disabled={deletingId === item.id}
                    aria-label={`Delete ${item.listingTitle}`}
                    className="inline-flex items-center justify-center bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] px-2.5 py-2 rounded-lg font-label text-label-sm transition-colors disabled:opacity-60"
                  >
                    {deletingId === item.id ? (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showCreateModal && (
        <CreateListingModal
          currency={currency}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {editingListing && (
        <CreateListingModal
          currency={currency}
          initialListing={editingListing}
          onClose={() => setEditingListing(null)}
          onSaved={() => router.refresh()}
        />
      )}
    </main>
  );
}
