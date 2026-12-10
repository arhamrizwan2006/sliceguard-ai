"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Handshake, LogOut, History, Store, Globe, Layers } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import {
  COUNTRY_OPTIONS,
  COUNTRY_TO_CURRENCY,
  isValidCountry,
  type CountryCode,
  type CurrencyCode,
} from "@/lib/currency";

export interface NavUser {
  id: string;
  name: string;
  email: string;
  emailVerified?: boolean;
  country?: string | null;
  currency?: string | null;
}

function inferCountryFromUser(user: NavUser | null): CountryCode {
  if (user?.country && isValidCountry(user.country)) {
    return user.country;
  }
  const match = COUNTRY_OPTIONS.find((opt) => opt.currency === user?.currency);
  return match ? match.country : "PK";
}

export function Navbar({ user }: { user: NavUser | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState<CountryCode>(() =>
    inferCountryFromUser(user)
  );
  const [savingPref, setSavingPref] = useState(false);
  const [prefError, setPrefError] = useState<string | null>(null);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  async function handleRegionChange(nextCountry: CountryCode) {
    const prevCountry = selectedCountry;
    const nextCurrency: CurrencyCode = COUNTRY_TO_CURRENCY[nextCountry];
    setSelectedCountry(nextCountry);
    setPrefError(null);
    setSavingPref(true);

    try {
      const res = await fetch("/api/user/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          country: nextCountry,
          currency: nextCurrency,
        }),
      });

      if (!res.ok) {
        setSelectedCountry(prevCountry);
        const data = await res.json().catch(() => null);
        setPrefError(data?.error || "Could not update region.");
        return;
      }

      router.refresh();
    } catch {
      setSelectedCountry(prevCountry);
      setPrefError("Network error updating region.");
    } finally {
      setSavingPref(false);
    }
  }

  const isVerifiedUser = Boolean(user && user.emailVerified !== false);

  return (
    <header className="border-b border-[#E5E7EB] bg-white sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#111827] hover:opacity-90 transition-opacity shrink-0"
        >
          <span className="w-8 h-8 rounded-lg bg-[#F97316] text-white flex items-center justify-center shadow-sm">
            <Handshake className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-headline text-headline-sm text-[#111827]">
            HaggleLab
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
          <Link
            href="/"
            className={`font-label text-label-lg transition-colors flex items-center gap-1.5 ${
              pathname === "/" || pathname?.startsWith("/listing")
                ? "text-[#F97316]"
                : "text-[#4B5563] hover:text-[#111827]"
            }`}
          >
            <Store className="w-4 h-4" aria-hidden="true" />
            Marketplace
          </Link>
          <Link
            href="/my-listings"
            className={`font-label text-label-lg transition-colors flex items-center gap-1.5 ${
              pathname?.startsWith("/my-listings")
                ? "text-[#F97316]"
                : "text-[#4B5563] hover:text-[#111827]"
            }`}
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
            My Listings
          </Link>
          <Link
            href="/history"
            className={`font-label text-label-lg transition-colors flex items-center gap-1.5 ${
              pathname?.startsWith("/history") || pathname?.startsWith("/results")
                ? "text-[#F97316]"
                : "text-[#4B5563] hover:text-[#111827]"
            }`}
          >
            <History className="w-4 h-4" aria-hidden="true" />
            Session History
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {isVerifiedUser && (
            <div className="flex items-center gap-1.5">
              <label className="sr-only" htmlFor="navbar-region-switcher">
                Region and Currency
              </label>
              <div className="relative flex items-center">
                <Globe
                  className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="navbar-region-switcher"
                  value={selectedCountry}
                  disabled={savingPref}
                  onChange={(e) =>
                    handleRegionChange(e.target.value as CountryCode)
                  }
                  title="Switch display country & currency for new negotiations"
                  className="bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] hover:border-[#D1D5DB] rounded-lg pl-7 pr-2.5 py-1.5 font-mono text-mono-sm focus:border-[#F97316] focus:outline-none disabled:opacity-60 cursor-pointer"
                >
                  {COUNTRY_OPTIONS.map((opt) => (
                    <option key={opt.country} value={opt.country}>
                      {opt.country} · {opt.currency}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <Link
            href="/my-listings"
            className="md:hidden inline-flex items-center justify-center bg-[#F9FAFB] text-[#4B5563] border border-[#E5E7EB] hover:text-[#111827] px-2.5 py-1.5 rounded-lg font-label text-label-sm"
          >
            My Items
          </Link>
          <Link
            href="/history"
            className="md:hidden inline-flex items-center justify-center bg-[#F9FAFB] text-[#4B5563] border border-[#E5E7EB] hover:text-[#111827] px-2.5 py-1.5 rounded-lg font-label text-label-sm"
          >
            History
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden lg:inline-flex items-center bg-[#F9FAFB] border border-[#E5E7EB] px-3 py-1.5 rounded-full font-body text-body-sm text-[#4B5563]">
                {user.name || user.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center justify-center gap-1.5 bg-white text-[#111827] border border-[#E5E7EB] hover:bg-[#F3F4F6] px-3.5 py-1.5 rounded-lg font-label text-label-md transition-colors duration-state-change disabled:opacity-50"
              >
                <LogOut className="w-4 h-4 text-[#4B5563]" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {signingOut ? "Signing Out..." : "Sign Out"}
                </span>
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className="inline-flex items-center justify-center bg-[#F97316] hover:bg-[#EA580C] text-white px-4 py-1.5 rounded-lg font-label text-label-md transition-colors duration-state-change"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
      {prefError && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border-t border-[#FECACA] text-[#991B1B] text-center py-1 px-4 font-body text-body-sm"
        >
          {prefError}
        </div>
      )}
    </header>
  );
}
