"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, ShieldCheck, ArrowRight, Loader2, Tag, AlertCircle, Plus, Trash2 } from "lucide-react";
import { formatDisplayPrice, type CurrencyCode } from "@/lib/currency";
import {
  GENERAL_CATEGORIES,
  getCategoryDefaultImage,
} from "@/lib/marketplace";
import { CreateListingModal } from "./CreateListingModal";
import { ListingPhoto } from "./DeviceIllustration";

export interface PublicScenario {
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

const CATEGORIES = ["All", ...GENERAL_CATEGORIES] as const;

const CONDITIONS = ["All", "New", "Like New", "Good", "Fair"] as const;

function matchesConditionFilter(conditionText: string, filter: string): boolean {
  if (filter === "All") return true;
  const lower = conditionText.toLowerCase();
  if (filter === "New") {
    return /\bnew\b/.test(lower) && !lower.includes("like new");
  }
  if (filter === "Like New") {
    return (
      lower.includes("like new") ||
      lower.includes("excellent") ||
      lower.includes("very good") ||
      lower.includes("refurbished")
    );
  }
  if (filter === "Good") {
    return lower.includes("good") && !lower.includes("very good");
  }
  if (filter === "Fair") {
    return lower.includes("fair") || lower.includes("light scratches");
  }
  return true;
}

export function LandingClient({
  scenarios,
  currency,
  isAuthenticated,
  isEmailVerified,
}: {
  scenarios: PublicScenario[];
  currency: CurrencyCode;
  isAuthenticated: boolean;
  isEmailVerified: boolean;
}) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [selectedCondition, setSelectedCondition] = useState<string>("All");
  const [startingId, setStartingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scenarios.filter((item) => {
      if (selectedCategory !== "All" && item.category !== selectedCategory) {
        return false;
      }
      if (!matchesConditionFilter(item.condition, selectedCondition)) {
        return false;
      }
      if (q) {
        const hay =
          `${item.listingTitle} ${item.description} ${item.category} ${item.persona} ${item.deviceSpecs}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scenarios, searchQuery, selectedCategory, selectedCondition]);

  function handleOpenCreateModal() {
    if (!isAuthenticated) {
      router.push("/auth");
      return;
    }
    if (!isEmailVerified) {
      router.push("/auth?verify=1");
      return;
    }
    setShowCreateModal(true);
  }

  async function handleDeleteCustomListing(listingId: string) {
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
      setError("Network error while deleting custom listing.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleQuickNegotiate(scenarioId: string) {
    setError(null);
    if (!isAuthenticated) {
      router.push(`/auth?scenario=${encodeURIComponent(scenarioId)}`);
      return;
    }
    if (!isEmailVerified) {
      router.push(`/auth?verify=1&scenario=${encodeURIComponent(scenarioId)}`);
      return;
    }

    setStartingId(scenarioId);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioId, timedChallenge: false }),
      });

      if (res.status === 401) {
        router.push(`/auth?scenario=${encodeURIComponent(scenarioId)}`);
        return;
      }
      if (res.status === 403) {
        router.push(`/auth?verify=1&scenario=${encodeURIComponent(scenarioId)}`);
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start negotiation session.");
        return;
      }

      router.push(`/negotiate/${data.session.id}`);
    } catch {
      setError("Network error while starting session. Please try again.");
    } finally {
      setStartingId(null);
    }
  }

  return (
    <main className="flex-1">
      {/* Compact Hero + Search */}
      <section className="bg-white border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 md:py-10 flex flex-col gap-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl flex flex-col gap-2.5">
              <div className="inline-flex items-center gap-1.5 bg-[#ECFDF5] text-[#059669] px-3 py-1 rounded-full font-label text-label-sm w-fit border border-[#A7F3D0]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Adaptive Marketplace Negotiation Simulator · {currency}</span>
              </div>
              <h1 className="font-headline text-display-lg-mobile md:text-[36px] md:leading-[44px] text-[#111827] text-balance">
                Inspect real listings, cite verified flaws, and negotiate smarter deals.
              </h1>
              <p className="font-body text-body-md md:text-body-lg text-[#4B5563]">
                Browse second-hand goods across 7 categories, spot reported defects, and bargain with adaptive AI sellers at your own pace or in Timed Challenge mode.
              </p>
            </div>

            {/* Search Bar + Custom Item CTA */}
            <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="w-full sm:w-80">
                <label className="sr-only" htmlFor="marketplace-search">
                  Search listings
                </label>
                <div className="relative flex items-center">
                  <Search
                    className="w-4 h-4 text-[#6B7280] absolute left-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="marketplace-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search phones, laptops, cameras, bikes..."
                    className="w-full bg-[#F9FAFB] text-[#111827] placeholder-[#6B7280] border border-[#E5E7EB] rounded-lg pl-10 pr-4 py-2.5 text-body-md focus:border-[#F97316] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="shrink-0 inline-flex items-center justify-center gap-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white px-4 py-2.5 rounded-lg font-label text-label-md transition-colors shadow-sm"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>List Custom Item</span>
              </button>
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-col gap-3 pt-1">
            <div
              className="flex items-center gap-2 overflow-x-auto pb-1"
              role="tablist"
              aria-label="Listing categories"
            >
              {CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(category)}
                    className={`shrink-0 px-3.5 py-2 rounded-lg font-label text-label-md border transition-colors duration-state-change ${
                      active
                        ? "bg-[#111827] text-white border-[#111827]"
                        : "bg-[#F9FAFB] text-[#4B5563] border-[#E5E7EB] hover:bg-[#F3F4F6] hover:text-[#111827]"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            {/* Condition Filter Pills */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-label text-label-sm text-[#6B7280] uppercase tracking-wider mr-1">
                Condition:
              </span>
              {CONDITIONS.map((cond) => {
                const active = selectedCondition === cond;
                return (
                  <button
                    key={cond}
                    type="button"
                    onClick={() => setSelectedCondition(cond)}
                    className={`px-3 py-1 rounded-full font-label text-label-sm border transition-colors ${
                      active
                        ? "bg-[#FFF7ED] text-[#EA580C] border-[#F97316]"
                        : "bg-white text-[#4B5563] border-[#E5E7EB] hover:bg-[#F9FAFB]"
                    }`}
                  >
                    {cond}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Product Grid */}
      <section className="max-w-7xl mx-auto px-4 lg:px-6 py-8 flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <p className="font-body text-body-md text-[#4B5563]">
            Showing{" "}
            <span className="font-semibold text-[#111827] tabular-nums">
              {filteredScenarios.length}
            </span>{" "}
            {filteredScenarios.length === 1 ? "listing" : "listings"} in{" "}
            <span className="font-mono font-semibold text-[#111827]">
              {currency}
            </span>
          </p>
          {(selectedCategory !== "All" ||
            selectedCondition !== "All" ||
            searchQuery.trim() !== "") && (
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("All");
                setSelectedCondition("All");
                setSearchQuery("");
              }}
              className="font-label text-label-md text-[#F97316] hover:text-[#EA580C]"
            >
              Reset filters
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-lg px-4 py-3 font-body text-body-md"
          >
            {error}
          </div>
        )}

        {filteredScenarios.length === 0 ? (
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-12 text-center flex flex-col items-center gap-3 shadow-sm">
            <p className="font-title text-title-md text-[#111827]">
              No listings match your current filters
            </p>
            <p className="font-body text-body-md text-[#6B7280]">
              Try clearing your search query or switching to All categories.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
            {filteredScenarios.map((scenario) => {
              const isStarting = startingId === scenario.id;
              const flawCount =
                scenario.defects.length + scenario.missingAccessories.length;
              const formattedPrice = formatDisplayPrice(
                scenario.askingPricePkr,
                currency,
                scenario.displayPrices
              );

              return (
                <article
                  key={scenario.id}
                  className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col h-full"
                >
                  <Link
                    href={`/listing/${scenario.id}`}
                    className="aspect-[4/3] w-full bg-[#F3F4F6] border-b border-[#E5E7EB] overflow-hidden block"
                  >
                    <ListingPhoto
                      src={
                        scenario.imageUrls[0] ||
                        getCategoryDefaultImage(scenario.category)
                      }
                      alt={scenario.listingTitle}
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                    />
                  </Link>

                  <div className="p-5 flex flex-col gap-3 flex-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 bg-[#F3F4F6] text-[#4B5563] px-2.5 py-0.5 rounded-full font-label text-label-sm">
                          <Tag className="w-3 h-3" aria-hidden="true" />
                          {scenario.category}
                        </span>
                        {scenario.isCustom && (
                          <span className="inline-flex items-center bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] px-2 py-0.5 rounded-full font-label text-label-sm">
                            Custom
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center bg-[#ECFDF5] text-[#059669] px-2.5 py-0.5 rounded-full font-label text-label-sm">
                        {scenario.condition}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/listing/${scenario.id}`}
                        className="font-title text-title-lg text-[#111827] hover:text-[#F97316] transition-colors leading-snug"
                      >
                        {scenario.listingTitle}
                      </Link>
                      <span className="font-mono text-mono-lg text-[#111827] tabular-nums shrink-0">
                        {formattedPrice}
                      </span>
                    </div>

                    <p className="font-body text-body-md text-[#4B5563] flex-1 line-clamp-2">
                      {scenario.description}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F3F4F6] text-body-sm">
                      <span className="text-[#4B5563] font-medium">
                        {scenario.sellerName} ·{" "}
                        <span className="text-[#6B7280] font-normal">
                          {scenario.persona}
                        </span>
                      </span>
                      {flawCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#D97706] font-label text-label-sm shrink-0">
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          {flawCount} {flawCount === 1 ? "flaw" : "flaws"}
                        </span>
                      )}
                    </div>
                  </div>

                  <footer className="px-5 pb-5 pt-1 flex items-center gap-2">
                    <Link
                      href={`/listing/${scenario.id}`}
                      className="flex-1 inline-flex items-center justify-center bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] px-3 py-2 rounded-lg font-label text-label-md transition-colors"
                    >
                      Inspect Listing
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleQuickNegotiate(scenario.id)}
                      disabled={startingId !== null}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white px-3 py-2 rounded-lg font-label text-label-md transition-colors disabled:opacity-60"
                    >
                      {isStarting ? (
                        <>
                          <Loader2
                            className="w-4 h-4 animate-spin"
                            aria-hidden="true"
                          />
                          <span>Starting...</span>
                        </>
                      ) : (
                        <>
                          <span>Negotiate Now</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </>
                      )}
                    </button>
                    {scenario.isCustom && scenario.isOwner && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomListing(scenario.id)}
                        disabled={deletingId === scenario.id}
                        aria-label={`Delete ${scenario.listingTitle}`}
                        title="Delete custom listing"
                        className="inline-flex items-center justify-center p-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] transition-colors disabled:opacity-60"
                      >
                        {deletingId === scenario.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="font-body text-body-sm text-[#6B7280]">
            HaggleLab · Marketplace Bargaining Simulator
          </span>
          <div className="flex items-center gap-6">
            <Link
              href="/history"
              className="font-body text-body-sm text-[#4B5563] hover:text-[#111827]"
            >
              Session History
            </Link>
            {!isAuthenticated && (
              <Link
                href="/auth"
                className="font-body text-body-sm text-[#4B5563] hover:text-[#111827]"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </footer>

      {showCreateModal && (
        <CreateListingModal
          currency={currency}
          onClose={() => setShowCreateModal(false)}
        />
      )}
    </main>
  );
}
