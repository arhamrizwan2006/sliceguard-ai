"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Copy, Check, Loader2 } from "lucide-react";
import type { CurrencyCode } from "@/lib/currency";

export function ResultsActions({
  scenarioId,
  scenarioActive,
  displayCurrency,
  timedChallenge,
  scorecardText,
}: {
  scenarioId: string;
  scenarioActive: boolean;
  displayCurrency: CurrencyCode;
  timedChallenge: boolean;
  scorecardText: string;
}) {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRetryListing() {
    setError(null);
    setRetrying(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId,
          currency: displayCurrency,
          timedMode: timedChallenge,
          timedChallenge,
          randomizeFloor: true,
        }),
      });

      if (res.status === 401) {
        router.push(`/auth?scenario=${encodeURIComponent(scenarioId)}`);
        return;
      }
      if (res.status === 403) {
        router.push(`/auth?verify=1&scenario=${encodeURIComponent(scenarioId)}`);
        return;
      }

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not start retry session.");
        setRetrying(false);
        return;
      }

      router.push(`/negotiate/${data.session.id}`);
    } catch {
      setError("Network error starting retry session.");
      setRetrying(false);
    }
  }

  async function handleCopyScorecard() {
    setError(null);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(scorecardText);
      } else {
        const el = document.createElement("textarea");
        el.value = scorecardText;
        el.setAttribute("readonly", "");
        el.style.position = "absolute";
        el.style.left = "-9999px";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Unable to copy scorecard to clipboard.");
    }
  }

  return (
    <div className="flex flex-col items-start sm:items-end gap-2">
      <div className="flex items-center gap-2.5 flex-wrap">
        <button
          type="button"
          onClick={handleCopyScorecard}
          className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F3F4F6] text-[#111827] border border-[#E5E7EB] px-4 py-2 rounded-lg font-label text-label-md transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-[#059669]" aria-hidden="true" />
              <span className="text-[#059669]">Copied to Clipboard</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-[#4B5563]" aria-hidden="true" />
              <span>Copy Deal Scorecard</span>
            </>
          )}
        </button>

        {scenarioActive && (
          <button
            type="button"
            onClick={handleRetryListing}
            disabled={retrying}
            className="inline-flex items-center gap-1.5 bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#C2410C] border border-[#FDBA74] px-4 py-2 rounded-lg font-label text-label-md transition-colors disabled:opacity-60"
          >
            {retrying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Starting Retry...</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retry Listing</span>
              </>
            )}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="font-body text-label-sm text-[#DC2626]">
          {error}
        </p>
      )}
    </div>
  );
}
