import type { PoolClient } from "pg";
import {
  formatSessionAmount,
  isValidCurrency,
  RATES_FROM_PKR,
  roundToNearest10,
  type CurrencyCode,
} from "./currency";
import {
  computeProcessScore,
  generateFeedbackFromRounds,
  type FinalResultPayload,
  type HistoricalRound,
  type OfferClassification,
  type RoundEventFlags,
  type ScenarioConfig,
  type SessionStatus,
  type TacticKey,
} from "./engine";

export interface SessionRow {
  id: string;
  user_id: string;
  scenario_id: string;
  status: SessionStatus;
  list_price: number;
  reservation_price: number;
  current_ask: number;
  flexibility_bps: number;
  patience: number;
  max_rounds: number;
  current_round: number;
  started_at: Date;
  expires_at: Date;
  last_turn_at: Date;
  ended_at: Date | null;
  final_offer: number | null;
  deal_score: number | null;
  process_score: number | null;
  final_result: FinalResultPayload | null;
  timed_challenge: boolean;
  display_currency: string;
  fx_rate_snapshot: Record<string, number> | null;
  scenario_name: string;
  listing_title: string;
  condition: string;
  description: string;
  persona: string;
  config: ScenarioConfig;
  asking_price_pkr: number | null;
  floor_price_pkr: number | null;
  display_prices: Record<string, number> | null;
  category: string | null;
  defects: string[] | null;
  missing_accessories: string[] | null;
  image_urls: string[] | null;
  seller_name: string | null;
  seller_joined: string | null;
}

export interface RoundRow {
  id: string;
  session_id: string;
  round_number: number;
  request_id: string;
  offer_amount: number;
  tactic: TacticKey;
  classification: OfferClassification;
  seller_response: string;
  counteroffer: number | null;
  patience_after: number;
  ask_after: number;
  event_flags: RoundEventFlags;
  response_json: unknown;
  created_at: Date;
}

export function isLegacySessionRow(
  fxRateSnapshot: Record<string, number> | null | undefined
): boolean {
  return !fxRateSnapshot || Object.keys(fxRateSnapshot).length === 0;
}

export function getDisplayedCurrentAskLocal(row: {
  current_ask: number;
  list_price: number;
  current_round: number;
  display_currency?: string | null;
  fx_rate_snapshot?: Record<string, number> | null;
  display_prices?: Record<string, number> | null;
}): number {
  if (isLegacySessionRow(row.fx_rate_snapshot)) {
    return Math.round(row.current_ask / 100);
  }

  const currency: CurrencyCode = isValidCurrency(row.display_currency)
    ? row.display_currency
    : "PKR";

  const snapshot = row.fx_rate_snapshot!;
  const rate =
    typeof snapshot[currency] === "number" && snapshot[currency] > 0
      ? snapshot[currency]
      : RATES_FROM_PKR[currency];

  if (row.current_ask === row.list_price) {
    if (
      row.display_prices &&
      typeof row.display_prices[currency] === "number" &&
      Number.isFinite(row.display_prices[currency])
    ) {
      return row.display_prices[currency];
    }
    return roundToNearest10(row.current_ask * rate);
  }

  return Math.round(row.current_ask * rate);
}

export function mapRoundRowToHistorical(row: RoundRow): HistoricalRound {
  return {
    roundNumber: row.round_number,
    offerAmount: row.offer_amount,
    tactic: row.tactic,
    classification: row.classification,
    counteroffer: row.counteroffer,
    patienceAfter: row.patience_after,
    askAfter: row.ask_after,
    eventFlags: row.event_flags,
  };
}

export function extractCitedFlawsHistory(rounds: RoundRow[]): string[] {
  const seen = new Set<string>();
  for (const r of rounds) {
    const fl = r.event_flags?.citedFlaw;
    const st = r.event_flags?.citedFlawStatus;
    if (
      typeof fl === "string" &&
      fl.trim().length > 0 &&
      (st === "valid_defect" || st === "valid_accessory")
    ) {
      seen.add(fl.trim().toLowerCase());
    }
  }
  return Array.from(seen);
}

// While a session is active, only these safe flags may reach the browser.
// Numeric flags (concessionCents, movementMultiplier, tacticMultiplier,
// patienceDelta, reversalDropRatio, defensiveShieldApplied) stay server-side.
const ACTIVE_PUBLIC_BOOLEAN_KEYS = [
  "reversal",
  "repeatedOffer",
  "responseDelayed",
  "consecutiveTacticRepeat",
] as const;

export function publicEventFlags(
  flags: RoundEventFlags | null | undefined,
  isTerminal: boolean
): Partial<RoundEventFlags> {
  if (!flags) {
    return {};
  }
  if (isTerminal) {
    return flags;
  }
  const out: Partial<RoundEventFlags> = {};
  for (const key of ACTIVE_PUBLIC_BOOLEAN_KEYS) {
    out[key] = Boolean(flags[key]);
  }
  if (flags.citedFlaw !== undefined) {
    out.citedFlaw = flags.citedFlaw;
  }
  if (flags.citedFlawStatus !== undefined) {
    out.citedFlawStatus = flags.citedFlawStatus;
  }
  return out;
}

export function serializeRoundPublic(row: RoundRow, isTerminal = false) {
  return {
    roundNumber: row.round_number,
    offerAmount: row.offer_amount,
    tactic: row.tactic,
    classification: row.classification,
    sellerResponse: row.seller_response,
    counteroffer: row.counteroffer,
    patienceAfter: row.patience_after,
    askAfter: row.ask_after,
    eventFlags: publicEventFlags(row.event_flags, isTerminal),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function serializeSessionPublic(row: SessionRow, rounds: RoundRow[]) {
  const isTerminal = row.status !== "active";
  const isLegacy = isLegacySessionRow(row.fx_rate_snapshot);
  const displayCurrency: CurrencyCode = isLegacy
    ? "USD"
    : isValidCurrency(row.display_currency)
    ? row.display_currency
    : "PKR";

  const snapshot = row.fx_rate_snapshot ?? {};
  const displayAskingPrice = getDisplayedCurrentAskLocal(row);
  const formattedListPrice = formatSessionAmount(row.list_price, {
    display_currency: displayCurrency,
    fx_rate_snapshot: snapshot,
  });
  const formattedCurrentAsk = isLegacy
    ? formatSessionAmount(row.current_ask, {
        display_currency: "USD",
        fx_rate_snapshot: {},
      })
    : formatSessionAmount(row.current_ask, {
        display_currency: displayCurrency,
        fx_rate_snapshot: snapshot,
      });

  return {
    id: row.id,
    scenarioId: row.scenario_id,
    status: row.status,
    isLegacy,
    timedChallenge: Boolean(row.timed_challenge),
    displayCurrency,
    fxRateSnapshot: snapshot,
    listPrice: row.list_price,
    currentAsk: row.current_ask,
    displayAskingPrice,
    formattedListPrice,
    formattedCurrentAsk,
    patience: row.patience,
    maxRounds: row.max_rounds,
    currentRound: row.current_round,
    startedAt: new Date(row.started_at).toISOString(),
    expiresAt: new Date(row.expires_at).toISOString(),
    lastTurnAt: new Date(row.last_turn_at).toISOString(),
    endedAt: row.ended_at ? new Date(row.ended_at).toISOString() : null,
    finalOffer: isTerminal ? row.final_offer : null,
    dealScore: row.status === "deal" ? row.deal_score : null,
    processScore:
      row.status === "walked_away" || row.status === "expired"
        ? row.process_score
        : null,
    finalResult: isTerminal ? row.final_result : null,
    scenario: {
      id: row.scenario_id,
      name: row.scenario_name,
      listingTitle: row.listing_title,
      condition: row.condition,
      description: row.description,
      persona: row.persona,
      category: row.category ?? null,
      sellerName: row.seller_name || row.config.sellerName,
      sellerJoined: row.seller_joined ?? null,
      deviceSpecs: row.config.deviceSpecs,
      sellerBio: row.config.sellerBio,
      openingMessage: row.config.openingMessage,
      defects: Array.isArray(row.defects) ? row.defects : [],
      missingAccessories: Array.isArray(row.missing_accessories)
        ? row.missing_accessories
        : [],
      imageUrls: Array.isArray(row.image_urls) ? row.image_urls : [],
      displayPrices: row.display_prices ?? {},
    },
    rounds: rounds.map((r) => serializeRoundPublic(r, isTerminal)),
  };
}

/**
 * Transitions an active TIMED CHALLENGE session whose server-side expires_at
 * has passed into 'expired' and persists its Process Score and FinalResult once.
 * Untimed sessions (timed_challenge = false) never expire.
 * Must be called while holding a FOR UPDATE lock on the session row.
 */
export async function expireSessionInTx(
  client: PoolClient,
  session: SessionRow,
  rounds: RoundRow[],
  now: Date
): Promise<SessionRow> {
  if (
    session.timed_challenge !== true ||
    session.status !== "active" ||
    new Date(session.expires_at).getTime() > now.getTime()
  ) {
    return session;
  }

  const historical = rounds.map(mapRoundRowToHistorical);
  const scoreBreakdown = computeProcessScore({
    status: "expired",
    listPrice: session.list_price,
    reservationPrice: session.reservation_price,
    patienceFinal: session.patience,
    rounds: historical,
  });

  const feedback = generateFeedbackFromRounds({
    status: "expired",
    persona: session.persona,
    listPrice: session.list_price,
    reservationPrice: session.reservation_price,
    finalOffer: null,
    patienceFinal: session.patience,
    rounds: historical,
    displayCurrency: session.display_currency,
    fxRateSnapshot: session.fx_rate_snapshot,
  });

  const finalResult: FinalResultPayload = {
    outcome: "expired",
    headline: "No Deal",
    reason: "The 4-minute session deadline expired.",
    revealed: {
      reservationPrice: session.reservation_price,
      baseOrFinalFlexibilityBps: session.flexibility_bps,
    },
    scoreBreakdown,
    feedback,
  };

  const endedAt = new Date(session.expires_at);
  const updateRes = await client.query<{
    status: SessionStatus;
    ended_at: Date;
    process_score: number;
    final_result: FinalResultPayload;
  }>(
    `UPDATE negotiation_sessions
     SET status = 'expired',
         ended_at = COALESCE(ended_at, expires_at),
         process_score = $2,
         final_result = $3::jsonb
     WHERE id = $1 AND status = 'active' AND timed_challenge = TRUE
     RETURNING status, ended_at, process_score, final_result`,
    [session.id, scoreBreakdown.total, JSON.stringify(finalResult)]
  );

  if (updateRes.rowCount && updateRes.rowCount > 0) {
    return {
      ...session,
      status: updateRes.rows[0].status,
      ended_at: updateRes.rows[0].ended_at ?? endedAt,
      process_score: updateRes.rows[0].process_score,
      final_result: updateRes.rows[0].final_result,
    };
  }

  return session;
}
