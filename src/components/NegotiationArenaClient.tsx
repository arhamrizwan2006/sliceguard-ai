"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Send, Loader2, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import {
  CURRENCY_SYMBOLS,
  formatCurrencyAmount,
  formatSessionAmount,
  type CurrencyCode,
} from "@/lib/currency";
import type {
  FinalResultPayload,
  OfferClassification,
  RoundEventFlags,
  SessionStatus,
  TacticKey,
} from "@/lib/engine";
import { DeviceIllustration, SellerAvatar } from "./DeviceIllustration";

export interface PublicRoundDTO {
  roundNumber: number;
  offerAmount: number;
  tactic: TacticKey;
  classification: OfferClassification;
  sellerResponse: string;
  counteroffer: number | null;
  patienceAfter: number;
  askAfter: number;
  eventFlags: Partial<RoundEventFlags>;
  createdAt: string;
}

export interface PublicSessionDTO {
  id: string;
  scenarioId: string;
  status: SessionStatus;
  isLegacy?: boolean;
  timedChallenge?: boolean;
  displayCurrency?: CurrencyCode;
  fxRateSnapshot?: Record<string, number>;
  displayAskingPrice?: number;
  listPrice: number;
  currentAsk: number;
  patience: number;
  maxRounds: number;
  currentRound: number;
  startedAt: string;
  expiresAt: string;
  lastTurnAt: string;
  endedAt: string | null;
  finalOffer: number | null;
  dealScore: number | null;
  processScore: number | null;
  finalResult: FinalResultPayload | null;
  scenario: {
    id: string;
    name: string;
    listingTitle: string;
    condition: string;
    description: string;
    persona: string;
    sellerName: string;
    deviceSpecs: string;
    sellerBio: string;
    openingMessage: string;
    defects?: string[];
    missingAccessories?: string[];
    imageUrls?: string[];
  };
  rounds: PublicRoundDTO[];
}

const TACTIC_OPTIONS: Array<{
  key: TacticKey;
  label: string;
  description: string;
}> = [
  {
    key: "none",
    label: "No Tactic",
    description: "Standard price offer without extra framing.",
  },
  {
    key: "justify_value",
    label: "Justify Value",
    description: "Rounds 1–3 with fair/strong offers. Cite condition or pickup.",
  },
  {
    key: "split_difference",
    label: "Split the Difference",
    description: "Best when offer is at least 85% of current asking price.",
  },
  {
    key: "walk_away_bluff",
    label: "Walk-Away Bluff",
    description: "Rounds 4–6 at or above floor. Repeated low bluffs cost -20 patience.",
  },
  {
    key: "cite_flaw",
    label: "Cite Flaw",
    description: "Point out a real listing defect or missing accessory for leverage.",
  },
];

function getTacticLabel(key: TacticKey): string {
  return TACTIC_OPTIONS.find((t) => t.key === key)?.label ?? "No Tactic";
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function NegotiationArenaClient({
  initialSession,
}: {
  initialSession: PublicSessionDTO;
}) {
  const router = useRouter();
  const [session, setSession] = useState<PublicSessionDTO>(initialSession);
  const initialIsLegacy =
    initialSession.isLegacy ??
    (!initialSession.fxRateSnapshot ||
      Object.keys(initialSession.fxRateSnapshot).length === 0);
  const [offerDollars, setOfferDollars] = useState<string>(() => {
    const baseAsk = initialIsLegacy
      ? Math.round(initialSession.currentAsk / 100)
      : initialSession.displayAskingPrice ?? initialSession.currentAsk;
    const suggested = Math.max(1, Math.round(baseAsk * 0.85));
    return String(suggested);
  });
  const [selectedTactic, setSelectedTactic] = useState<TacticKey>("none");
  const [citedFlaw, setCitedFlaw] = useState<string>("");
  const [pendingRequestId, setPendingRequestId] = useState<string>(() =>
    crypto.randomUUID()
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, new Date(initialSession.expiresAt).getTime() - Date.now())
  );

  const isLegacy =
    session.isLegacy ??
    (!session.fxRateSnapshot ||
      Object.keys(session.fxRateSnapshot).length === 0);
  const displayCurrency: CurrencyCode = isLegacy
    ? "USD"
    : session.displayCurrency ?? "PKR";
  const isTimed = session.timedChallenge === true;

  const fmt = (amount: number) =>
    formatSessionAmount(amount, {
      display_currency: displayCurrency,
      fx_rate_snapshot: isLegacy ? {} : session.fxRateSnapshot ?? {},
    });

  const threadRef = useRef<HTMLDivElement | null>(null);
  const expiryHandledRef = useRef(false);

  // Scroll thread to bottom when rounds update
  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [session.rounds.length, session.status]);

  // Opt-in 4-minute total countdown synced to server expiresAt (timedChallenge === true only)
  useEffect(() => {
    if (!isTimed || session.status !== "active") {
      setRemainingMs(0);
      return;
    }

    const expiresAtMs = new Date(session.expiresAt).getTime();

    const tick = () => {
      const left = Math.max(0, expiresAtMs - Date.now());
      setRemainingMs(left);

      if (left <= 0 && !expiryHandledRef.current) {
        expiryHandledRef.current = true;
        void (async () => {
          try {
            const res = await fetch(`/api/sessions/${session.id}`);
            if (res.ok) {
              const data = await res.json();
              setSession(data.session);
              if (data.session.status !== "active") {
                router.push(`/results/${session.id}`);
              }
            }
          } catch {
            // Keep UI interactive if offline
          }
        })();
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [isTimed, session.id, session.status, session.expiresAt, router]);

  function handleOfferInputChange(value: string) {
    setOfferDollars(value);
    setError(null);
    // New buyer input starts a new action UUID
    setPendingRequestId(crypto.randomUUID());
  }

  function handleTacticSelect(tactic: TacticKey) {
    setSelectedTactic(tactic);
    let nextFlaw = citedFlaw;
    if (tactic === "cite_flaw" && !citedFlaw) {
      const firstFlaw =
        session.scenario.defects?.[0] ??
        session.scenario.missingAccessories?.[0] ??
        "";
      nextFlaw = firstFlaw;
      setCitedFlaw(firstFlaw);
    }
    if (tactic !== "cite_flaw" || nextFlaw.trim()) {
      setError(null);
    }
    setPendingRequestId(crypto.randomUUID());
  }

  async function handleSubmitOffer(e: React.FormEvent) {
    e.preventDefault();
    if (session.status !== "active" || submitting) return;

    if (selectedTactic === "cite_flaw" && !citedFlaw.trim()) {
      setError("Select a reported flaw or enter one before submitting.");
      return;
    }

    const trimmed = offerDollars.trim();
    if (!/^\d+$/.test(trimmed)) {
      setError(`Enter a valid positive whole-number amount in ${displayCurrency}.`);
      return;
    }

    const enteredAmount = Number(trimmed);
    if (!Number.isSafeInteger(enteredAmount) || enteredAmount <= 0) {
      setError(`Offer must be a positive whole amount in ${displayCurrency}.`);
      return;
    }

    const requestId = pendingRequestId;
    const payload = isLegacy
      ? {
          offerAmount: enteredAmount * 100,
          tactic: selectedTactic,
          ...(selectedTactic === "cite_flaw" ? { citedFlaw: citedFlaw.trim() } : {}),
          requestId,
        }
      : {
          offerLocalAmount: enteredAmount,
          tactic: selectedTactic,
          ...(selectedTactic === "cite_flaw" ? { citedFlaw: citedFlaw.trim() } : {}),
          requestId,
        };

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/sessions/${session.id}/offer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        if (data?.session) {
          setSession(data.session);
          if (data.session.status !== "active") {
            router.push(`/results/${session.id}`);
            return;
          }
        }
        setError(data?.error || "Could not process offer. You can safely retry.");
        return;
      }

      if (data?.session) {
        setSession(data.session);
        // Generate a fresh UUID for the next distinct buyer action
        setPendingRequestId(crypto.randomUUID());

        if (data.session.status === "active") {
          setOfferDollars("");
        } else {
          setTimeout(() => {
            router.push(`/results/${session.id}`);
          }, 900);
        }
      }
    } catch {
      // Network error: keep the exact same pendingRequestId so retrying sends the same UUID
      setError(
        "Network error submitting offer. Click Submit Offer again to safely retry."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const patience = session.patience;
  const patienceColor =
    patience > 55
      ? "text-[#059669]"
      : patience > 30
      ? "text-[#D97706]"
      : "text-[#DC2626]";
  const patienceBarColor =
    patience > 55
      ? "bg-[#059669]"
      : patience > 30
      ? "bg-[#D97706]"
      : "bg-[#DC2626]";
  const patienceHint =
    patience > 55
      ? "Seller is engaged. Avoid aggressive lowballs to keep patience high."
      : patience > 30
      ? "Seller patience is wearing thin. Keep your next offer constructive."
      : "Warning: seller patience is critically low and close to walking away.";

  const activeTacticDesc =
    TACTIC_OPTIONS.find((t) => t.key === selectedTactic)?.description ?? "";

  const displayRound =
    session.status === "active"
      ? Math.min(session.maxRounds, session.currentRound + 1)
      : session.currentRound;

  const isLowTime = session.status === "active" && remainingMs <= 30_000;
  const defectsList = session.scenario.defects ?? [];
  const missingAccessoriesList = session.scenario.missingAccessories ?? [];

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Main Conversation & Offer Controls (8 cols) */}
        <section
          className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-xl flex flex-col overflow-hidden shadow-sm"
          aria-label="Negotiation conversation"
        >
          {/* Seller & Product Header */}
          <header className="bg-[#F9FAFB] border-b border-[#E5E7EB] p-4 lg:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <SellerAvatar
                sellerName={session.scenario.sellerName}
                scenarioId={session.scenarioId}
                size="lg"
                showActiveDot={session.status === "active"}
              />
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-title text-title-lg text-[#111827]">
                    {session.scenario.sellerName}
                  </h1>
                  <span className="bg-white text-[#4B5563] border border-[#E5E7EB] px-2.5 py-0.5 rounded-full text-label-sm font-label">
                    {session.scenario.persona}
                  </span>
                </div>
                <p className="font-body text-body-sm text-[#4B5563]">
                  {session.scenario.sellerBio}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-white border border-[#E5E7EB] rounded-lg p-2">
              <DeviceIllustration
                scenarioId={session.scenarioId}
                imageUrl={session.scenario.imageUrls?.[0]}
                title={session.scenario.listingTitle}
                compact
              />
              <div>
                <p className="font-label text-label-lg text-[#111827]">
                  {session.scenario.listingTitle}
                </p>
                <p className="font-body text-body-sm text-[#4B5563]">
                  {session.scenario.condition} · Listed{" "}
                  <span className="font-mono font-semibold text-[#111827] tabular-nums">
                    {fmt(session.listPrice)}
                  </span>
                </p>
              </div>
            </div>
          </header>

          {/* Message Thread */}
          <div
            ref={threadRef}
            className="p-4 lg:p-6 flex flex-col gap-4 min-h-[380px] max-h-[520px] overflow-y-auto bg-[#F7F8FA]"
          >
            {/* Opening Seller Message */}
            <div className="flex items-start gap-2.5 max-w-xl">
              <SellerAvatar
                sellerName={session.scenario.sellerName}
                scenarioId={session.scenarioId}
                size="sm"
              />
              <div className="bg-white border border-[#E5E7EB] rounded-xl p-4 flex flex-col gap-1.5 shadow-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-label text-label-md text-[#111827]">
                    {session.scenario.sellerName}
                  </span>
                  <span className="font-body text-body-sm text-[#6B7280]">
                    Opening
                  </span>
                </div>
                <p className="font-body text-body-md text-[#374151] text-pretty">
                  {session.scenario.openingMessage}
                </p>
                <div className="pt-1 flex items-center gap-2">
                  <span className="inline-flex items-center bg-[#F3F4F6] border border-[#E5E7EB] px-2.5 py-1 rounded-md text-mono-sm font-mono text-[#111827] tabular-nums">
                    Asking: {fmt(session.listPrice)}
                  </span>
                </div>
              </div>
            </div>

            {/* Recorded Rounds */}
            {session.rounds.map((round) => {
              const isLastRound =
                round.roundNumber === session.rounds[session.rounds.length - 1]?.roundNumber;
              const isDealRound = isLastRound && session.status === "deal";
              const isWalkedRound =
                isLastRound && session.status === "walked_away";

              return (
                <React.Fragment key={round.roundNumber}>
                  {/* Buyer Message */}
                  <div className="flex items-start justify-end gap-2.5">
                    <div className="bg-[#FFF7ED] border border-[#FED7AA] rounded-xl p-4 flex flex-col gap-1.5 max-w-xl shadow-sm">
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-label text-label-md text-[#111827]">
                          You · Round {round.roundNumber}
                        </span>
                        <span className="bg-white text-[#EA580C] border border-[#FDBA74] px-2.5 py-0.5 rounded-full text-label-sm font-label">
                          {getTacticLabel(round.tactic)}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-[#111827] text-pretty">
                        Submitted an offer of{" "}
                        <span className="font-mono font-semibold tabular-nums">
                          {fmt(round.offerAmount)}
                        </span>
                        {round.tactic !== "none"
                          ? ` using ${getTacticLabel(round.tactic)}.`
                          : "."}
                      </p>
                      <div className="pt-1 flex items-center justify-end gap-2">
                        <span className="inline-flex items-center bg-white border border-[#FED7AA] px-2.5 py-1 rounded-md text-mono-sm font-mono text-[#C2410C] tabular-nums">
                          Offer: {fmt(round.offerAmount)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Seller Reply */}
                  <div className="flex items-start gap-2.5 max-w-xl">
                    <SellerAvatar
                      sellerName={session.scenario.sellerName}
                      scenarioId={session.scenarioId}
                      size="sm"
                    />
                    <div
                      className={`bg-white rounded-xl p-4 flex flex-col gap-1.5 border shadow-sm ${
                        isDealRound
                          ? "border-[#059669]"
                          : isWalkedRound
                          ? "border-[#DC2626]"
                          : "border-[#E5E7EB]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-label text-label-md text-[#111827]">
                          {session.scenario.sellerName}
                        </span>
                        <span className="font-body text-body-sm text-[#6B7280]">
                          Round {round.roundNumber}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-[#374151] text-pretty">
                        {round.sellerResponse}
                      </p>
                      <div className="pt-1 flex items-center gap-2 flex-wrap">
                        {isDealRound && (
                          <span className="inline-flex items-center gap-1 bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] px-2.5 py-1 rounded-md text-label-sm font-label">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Deal Accepted at {fmt(round.offerAmount)}
                          </span>
                        )}
                        {isWalkedRound && (
                          <span className="inline-flex items-center gap-1 bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] px-2.5 py-1 rounded-md text-label-sm font-label">
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            No Deal · Seller Walked Away
                          </span>
                        )}
                        {!isDealRound && !isWalkedRound && round.counteroffer !== null && (
                          <span className="inline-flex items-center bg-[#F9FAFB] border border-[#D1D5DB] px-2.5 py-1 rounded-md text-mono-sm font-mono text-[#111827] tabular-nums">
                            Counteroffer: {fmt(round.counteroffer)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}

            {session.status === "expired" && (
              <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4 flex items-center justify-between gap-4">
                <span className="font-body text-body-md text-[#991B1B]">
                  The 4-minute session clock expired before an agreement was reached.
                </span>
                <Link
                  href={`/results/${session.id}`}
                  className="shrink-0 bg-[#F97316] hover:bg-[#EA580C] text-white px-4 py-1.5 rounded-lg font-label text-label-md"
                >
                  View Results
                </Link>
              </div>
            )}
          </div>

          {/* Offer Controls or Terminal CTA */}
          {session.status === "active" ? (
            <div className="border-t border-[#E5E7EB] bg-white p-4 lg:p-6 flex flex-col gap-4">
              {/* Tactic Selector Cards */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="font-label text-label-md text-[#111827]">
                    Select Negotiation Tactic
                  </span>
                  <span className="font-body text-body-sm text-[#6B7280]">
                    {activeTacticDesc}
                  </span>
                </div>

                <div
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2"
                  role="radiogroup"
                  aria-label="Negotiation tactics"
                >
                  {TACTIC_OPTIONS.map((tactic) => {
                    const isSelected = selectedTactic === tactic.key;
                    return (
                      <button
                        key={tactic.key}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleTacticSelect(tactic.key)}
                        disabled={submitting}
                        className={`rounded-lg px-3 py-2.5 text-left transition-colors duration-state-change border flex flex-col gap-1 ${
                          isSelected
                            ? "bg-[#FFF7ED] border-[#F97316] text-[#C2410C]"
                            : "bg-[#F9FAFB] border-[#E5E7EB] text-[#4B5563] hover:border-[#D1D5DB] hover:bg-[#F3F4F6]"
                        }`}
                      >
                        <span className="font-label text-label-md block text-[#111827]">
                          {tactic.label}
                        </span>
                        <span className="font-body text-body-sm text-[#6B7280] leading-snug">
                          {tactic.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedTactic === "cite_flaw" && (
                <div className="flex flex-col gap-2.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-3.5">
                  <span className="font-label text-label-md text-[#92400E]">
                    Quick-pick a reported defect or missing accessory (or type your own):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {defectsList.map((defect) => (
                      <button
                        key={`def-${defect}`}
                        type="button"
                        onClick={() => {
                          setCitedFlaw(defect);
                          setError(null);
                          setPendingRequestId(crypto.randomUUID());
                        }}
                        className={`px-2.5 py-1 rounded-full text-body-sm border transition-colors ${
                          citedFlaw === defect
                            ? "border-[#F97316] bg-[#FFF7ED] text-[#C2410C] font-medium"
                            : "border-[#FCD34D] bg-white text-[#78350F] hover:border-[#F97316]"
                        }`}
                      >
                        Defect: {defect}
                      </button>
                    ))}
                    {missingAccessoriesList.map((acc) => (
                      <button
                        key={`acc-${acc}`}
                        type="button"
                        onClick={() => {
                          setCitedFlaw(acc);
                          setError(null);
                          setPendingRequestId(crypto.randomUUID());
                        }}
                        className={`px-2.5 py-1 rounded-full text-body-sm border transition-colors ${
                          citedFlaw === acc
                            ? "border-[#F97316] bg-[#FFF7ED] text-[#C2410C] font-medium"
                            : "border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#F97316]"
                        }`}
                      >
                        Missing: {acc}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={citedFlaw}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCitedFlaw(val);
                      if (val.trim()) {
                        setError(null);
                      }
                      setPendingRequestId(crypto.randomUUID());
                    }}
                    placeholder="Enter flaw or missing accessory"
                    className="bg-white text-[#111827] placeholder-[#6B7280] border border-[#E5E7EB] rounded-lg px-3 py-2 text-body-sm focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] rounded-lg px-4 py-2.5 font-body text-body-sm"
                >
                  {error}
                </div>
              )}

              {/* Offer Input + Submit */}
              <form
                onSubmit={handleSubmitOffer}
                className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
              >
                <label className="flex flex-col gap-1 flex-1">
                  <span className="font-label text-label-md text-[#4B5563]">
                    {isLegacy
                      ? "Your Offer (Whole USD Dollars)"
                      : `Your Offer (${displayCurrency})`}
                  </span>
                  <div className="relative flex items-center">
                    <span
                      aria-hidden="true"
                      className="absolute left-3 font-mono text-mono-md text-[#6B7280] select-none"
                    >
                      {CURRENCY_SYMBOLS[displayCurrency].trim()}
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      required
                      disabled={submitting}
                      value={offerDollars}
                      onChange={(e) => handleOfferInputChange(e.target.value)}
                      className="w-full bg-[#F9FAFB] text-[#111827] placeholder-[#6B7280] border border-[#E5E7EB] rounded-lg pl-12 pr-4 py-2.5 font-mono text-mono-md tabular-nums focus:border-[#F97316] focus:bg-white focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white px-6 py-2.5 rounded-lg font-label text-label-lg transition-colors duration-state-change h-11 disabled:opacity-60 shadow-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>Submit Offer</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <div className="border-t border-[#E5E7EB] bg-[#F9FAFB] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <p className="font-title text-title-md text-[#111827]">
                  {session.status === "deal"
                    ? "Negotiation Complete — Deal Accepted"
                    : "Negotiation Ended — No Deal"}
                </p>
                <p className="font-body text-body-sm text-[#4B5563]">
                  Your score breakdown and the seller&apos;s hidden reservation floor are ready.
                </p>
              </div>
              <Link
                href={`/results/${session.id}`}
                className="inline-flex items-center justify-center bg-[#F97316] hover:bg-[#EA580C] text-white px-5 py-2.5 rounded-lg font-label text-label-lg transition-colors"
              >
                View Full Results
              </Link>
            </div>
          )}
        </section>

        {/* Right Side Info Panel (4 cols) */}
        <aside className="lg:col-span-4 flex flex-col gap-6" aria-label="Session telemetry">
          <article className="bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-col gap-5 shadow-sm">
            <header className="flex items-center justify-between gap-3">
              <h2 className="font-title text-title-md text-[#111827]">
                Session Telemetry
              </h2>
              <span
                role="status"
                className="inline-flex items-center bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] px-3 py-1 rounded-full font-mono text-mono-sm tabular-nums"
              >
                Round {displayRound} of {session.maxRounds}
              </span>
            </header>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-3.5 flex flex-col gap-1">
                <span className="font-label text-label-md text-[#4B5563]">
                  Seller Asking
                </span>
                <span className="font-mono text-mono-lg text-[#111827] tabular-nums">
                  {isLegacy
                    ? fmt(session.currentAsk)
                    : formatCurrencyAmount(
                        session.displayAskingPrice ?? session.currentAsk,
                        displayCurrency
                      )}
                </span>
                <span className="font-body text-body-sm text-[#6B7280] tabular-nums">
                  Listed at {fmt(session.listPrice)}
                </span>
              </div>

              <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-3.5 flex flex-col gap-1">
                <span className="font-label text-label-md text-[#4B5563]">
                  {isTimed ? "Time Remaining" : "Session Pace"}
                </span>
                {isTimed ? (
                  <>
                    <span
                      className={`font-mono text-mono-lg tabular-nums ${
                        isLowTime ? "text-[#DC2626]" : "text-[#111827]"
                      }`}
                    >
                      {formatCountdown(remainingMs)}
                    </span>
                    <span className="font-body text-body-sm text-[#6B7280]">
                      4:00 timed challenge
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-mono text-mono-md text-[#111827]">
                      Untimed Session
                    </span>
                    <span className="font-body text-body-sm text-[#6B7280]">
                      No turn clock penalty
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Seller Patience Meter */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-[#4B5563]">
                  Seller Patience
                </span>
                <span className={`font-mono text-mono-sm tabular-nums ${patienceColor}`}>
                  {patience} / 100
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#F3F4F6] rounded-full overflow-hidden border border-[#E5E7EB]">
                <div
                  className={`h-full rounded-full transition-all duration-meter-update ease-meter-update ${patienceBarColor}`}
                  style={{ width: `${patience}%` }}
                />
              </div>
              {patience <= 30 && session.status === "active" && (
                <div className="flex items-center gap-1.5 text-[#DC2626] font-label text-label-sm">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Low Patience Warning</span>
                </div>
              )}
              <p className="font-body text-body-sm text-[#4B5563] text-balance">
                {patienceHint}
              </p>
            </div>
          </article>

          {/* Listing Notes Card */}
          <article className="bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-col gap-4 shadow-sm">
            <h3 className="font-title text-title-md text-[#111827]">
              Listing Notes
            </h3>
            <dl className="flex flex-col gap-2">
              <div className="flex items-center justify-between py-1.5 border-b border-[#F3F4F6] gap-2">
                <dt className="font-body text-body-sm text-[#6B7280]">
                  Device
                </dt>
                <dd className="font-label text-label-md text-[#111827] text-right">
                  {session.scenario.deviceSpecs}
                </dd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#F3F4F6] gap-2">
                <dt className="font-body text-body-sm text-[#6B7280]">
                  Condition
                </dt>
                <dd className="font-label text-label-md text-[#111827] text-right">
                  {session.scenario.condition}
                </dd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#F3F4F6] gap-2">
                <dt className="font-body text-body-sm text-[#6B7280]">
                  Seller Profile
                </dt>
                <dd className="font-label text-label-md text-[#111827] text-right">
                  {session.scenario.persona}
                </dd>
              </div>
              <div className="flex items-center justify-between py-1.5 gap-2">
                <dt className="font-body text-body-sm text-[#6B7280]">
                  Turns Completed
                </dt>
                <dd className="font-mono text-mono-sm text-[#111827] tabular-nums">
                  {session.currentRound} / {session.maxRounds}
                </dd>
              </div>
            </dl>

            {(defectsList.length > 0 || missingAccessoriesList.length > 0) && (
              <div className="pt-3 border-t border-[#E5E7EB] flex flex-col gap-2.5">
                {defectsList.length > 0 && (
                  <div>
                    <span className="font-label text-label-sm text-[#92400E] block mb-1">
                      Reported Defects
                    </span>
                    <ul className="list-disc pl-4 text-body-sm text-[#4B5563] space-y-0.5">
                      {defectsList.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {missingAccessoriesList.length > 0 && (
                  <div>
                    <span className="font-label text-label-sm text-[#374151] block mb-1">
                      Missing Accessories
                    </span>
                    <ul className="list-disc pl-4 text-body-sm text-[#4B5563] space-y-0.5">
                      {missingAccessoriesList.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <Link
              href="/history"
              className="w-full inline-flex items-center justify-center bg-[#F9FAFB] text-[#111827] border border-[#E5E7EB] hover:bg-[#F3F4F6] px-4 py-2 rounded-lg font-label text-label-md transition-colors"
            >
              View Session History
            </Link>
          </article>
        </aside>
      </div>
    </main>
  );
}
