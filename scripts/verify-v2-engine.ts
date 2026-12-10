import assert from "node:assert/strict";
import {
  formatSessionAmount,
  RATES_FROM_PKR,
  resolveOfferToPkr,
} from "../src/lib/currency";
import {
  processTurn,
  type HistoricalRound,
  type SessionState,
} from "../src/lib/engine";

function makeV2Session(overrides: Partial<SessionState> = {}): SessionState {
  const startedAt = new Date("2026-12-09T10:00:00.000Z");
  return {
    id: "00000000-0000-4000-8000-000000000002",
    scenarioId: "urgent-student",
    persona: "Urgent Student",
    sellerName: "Leo Park",
    listingTitle: "Used iPhone 14",
    status: "active",
    listPrice: 125000,
    reservationPrice: 100000,
    currentAsk: 125000,
    flexibilityBps: 3600,
    patience: 100,
    maxRounds: 6,
    currentRound: 0,
    startedAt,
    expiresAt: new Date(startedAt.getTime() + 240_000),
    lastTurnAt: startedAt,
    timedChallenge: false,
    listingDefects: ["Light bezel scuffs on bottom edge", "Battery health at 89%"],
    listingMissingAccessories: ["Original USB-C power adapter"],
    displayCurrency: "PKR",
    fxRateSnapshot: RATES_FROM_PKR,
    ...overrides,
  };
}

// 1. Untimed session (timedChallenge: false): >45s turn delay incurs 0 patience penalty
{
  const session = makeV2Session({ timedChallenge: false });
  const res = processTurn({
    session,
    rounds: [],
    offerAmount: 105000, // reasonable (>= 100,000, < 100,000 + 0.7 * 25,000 = 117,500) -> -10 patience
    tactic: "none",
    now: new Date(session.startedAt.getTime() + 90_000),
  });
  assert.equal(res.eventFlags.responseDelayed, false);
  assert.equal(res.patienceAfter, 90, "Untimed session must not apply -3 delay penalty");
}

// 2. Timed challenge (timedChallenge: true): >45s turn delay incurs -3 patience penalty
{
  const session = makeV2Session({ timedChallenge: true });
  const res = processTurn({
    session,
    rounds: [],
    offerAmount: 105000, // -10 reasonable -3 delay = -13
    tactic: "none",
    now: new Date(session.startedAt.getTime() + 90_000),
  });
  assert.equal(res.eventFlags.responseDelayed, true);
  assert.equal(res.patienceAfter, 87, "Timed challenge must apply -3 delay penalty");
}

// 3. Valid "cite_flaw" shields a 74%-of-floor offer from defensive mode;
//    repeated citation of the same flaw and invented flaws do NOT shield it.
{
  const session = makeV2Session();
  const offer74Pct = 74000; // 74% of 100,000 floor (between 68% and 82%)

  // A: Fresh valid defect -> shielded from defensive mode
  const validDefectTurn = processTurn({
    session,
    rounds: [],
    offerAmount: offer74Pct,
    tactic: "cite_flaw",
    citedFlaw: "  light bezel scuffs on bottom edge ",
    now: new Date(session.startedAt.getTime() + 10_000),
  });
  assert.equal(validDefectTurn.classification, "low");
  assert.equal(validDefectTurn.eventFlags.defensiveModeTriggered, false);
  assert.equal(validDefectTurn.eventFlags.defensiveShieldApplied, true);
  assert.equal(validDefectTurn.eventFlags.citedFlawStatus, "valid_defect");
  assert.equal(validDefectTurn.eventFlags.tacticMultiplier, 1.18);
  assert.equal(validDefectTurn.eventFlags.tacticAppropriateForScoring, true);
  assert.equal(validDefectTurn.flexibilityBpsAfter, 3600);
  assert.equal(validDefectTurn.patienceAfter, 85); // -15 low offer only

  // Also confirm valid missing accessory on a reasonable offer gives 1.12x
  const validAccTurn = processTurn({
    session,
    rounds: [],
    offerAmount: 105000,
    tactic: "cite_flaw",
    citedFlaw: "Original USB-C power adapter",
    now: new Date(session.startedAt.getTime() + 10_000),
  });
  assert.equal(validAccTurn.eventFlags.citedFlawStatus, "valid_accessory");
  assert.equal(validAccTurn.eventFlags.tacticMultiplier, 1.12);
  assert.equal(validAccTurn.eventFlags.tacticAppropriateForScoring, true);

  // B: Repeated citation of the same flaw -> NO shield -> triggers defensive mode
  const priorRound: HistoricalRound = {
    roundNumber: 1,
    offerAmount: 74000,
    tactic: "cite_flaw",
    classification: "low",
    counteroffer: validDefectTurn.counteroffer,
    patienceAfter: validDefectTurn.patienceAfter,
    askAfter: validDefectTurn.askAfter,
    eventFlags: validDefectTurn.eventFlags,
  };
  const repeatSession = makeV2Session({
    currentRound: 1,
    patience: validDefectTurn.patienceAfter,
    currentAsk: validDefectTurn.askAfter,
  });
  const repeatFlawTurn = processTurn({
    session: repeatSession,
    rounds: [priorRound],
    offerAmount: 75000, // higher than 74000 (not repeated offer), still 75% < 82%
    tactic: "cite_flaw",
    citedFlaw: "Light bezel scuffs on bottom edge",
    now: new Date(session.startedAt.getTime() + 20_000),
  });
  assert.equal(repeatFlawTurn.classification, "extremely_low");
  assert.equal(repeatFlawTurn.eventFlags.citedFlawStatus, "already_cited");
  assert.equal(repeatFlawTurn.eventFlags.defensiveModeTriggered, true);
  assert.equal(repeatFlawTurn.eventFlags.defensiveShieldApplied, false);
  assert.equal(repeatFlawTurn.eventFlags.tacticMultiplier, 0.85);
  assert.equal(repeatFlawTurn.eventFlags.tacticAppropriateForScoring, false);
  assert.equal(repeatFlawTurn.flexibilityBpsAfter, Math.round(3600 * 0.85));

  // C: Invented / invalid flaw -> NO shield + -4 patience + 0.80x -> triggers defensive mode
  const invalidFlawTurn = processTurn({
    session,
    rounds: [],
    offerAmount: offer74Pct,
    tactic: "cite_flaw",
    citedFlaw: "Cracked motherboard",
    now: new Date(session.startedAt.getTime() + 10_000),
  });
  assert.equal(invalidFlawTurn.classification, "extremely_low");
  assert.equal(invalidFlawTurn.eventFlags.citedFlawStatus, "invalid");
  assert.equal(invalidFlawTurn.eventFlags.defensiveModeTriggered, true);
  assert.equal(invalidFlawTurn.eventFlags.defensiveShieldApplied, false);
  assert.equal(invalidFlawTurn.eventFlags.tacticMultiplier, 0.8);
  assert.equal(invalidFlawTurn.eventFlags.invalidFlawPenalty, 4);
  assert.equal(invalidFlawTurn.eventFlags.tacticAppropriateForScoring, false);
  assert.equal(invalidFlawTurn.flexibilityBpsAfter, Math.round(3600 * 0.85));
  assert.equal(invalidFlawTurn.patienceAfter, 66); // 100 - 30 (extremely_low) - 4 (invalid flaw)
}

// 4. Single-conversion check (USD $450 / AED 1,660 -> 125,000 PKR once, no double-conversion; $449 no snap)
{
  const usdExactPkr = resolveOfferToPkr({
    localAmount: 450,
    currency: "USD",
    canonicalPkrPrice: 125000,
    displayedLocalPrice: 450,
    snapshotRates: RATES_FROM_PKR,
  });
  assert.equal(usdExactPkr, 125000);
  assert.equal(
    formatSessionAmount(usdExactPkr, {
      display_currency: "USD",
      fx_rate_snapshot: RATES_FROM_PKR,
    }),
    "$450"
  );

  const aedExactPkr = resolveOfferToPkr({
    localAmount: 1660,
    currency: "AED",
    canonicalPkrPrice: 125000,
    displayedLocalPrice: 1660,
    snapshotRates: RATES_FROM_PKR,
  });
  assert.equal(aedExactPkr, 125000);
  assert.equal(
    formatSessionAmount(aedExactPkr, {
      display_currency: "AED",
      fx_rate_snapshot: RATES_FROM_PKR,
    }),
    "AED 1,660"
  );

  // $449 does NOT snap to 125,000 and does NOT trigger immediate acceptance
  const usd449Pkr = resolveOfferToPkr({
    localAmount: 449,
    currency: "USD",
    canonicalPkrPrice: 125000,
    displayedLocalPrice: 450,
    snapshotRates: RATES_FROM_PKR,
  });
  assert.equal(usd449Pkr, Math.round(449 / RATES_FROM_PKR.USD));
  assert.ok(usd449Pkr < 125000);

  const usdSession = makeV2Session({
    displayCurrency: "USD",
    fxRateSnapshot: RATES_FROM_PKR,
  });
  const turn449 = processTurn({
    session: usdSession,
    rounds: [],
    offerAmount: usd449Pkr,
    tactic: "none",
    now: new Date(usdSession.startedAt.getTime() + 10_000),
  });
  assert.equal(turn449.statusAfter, "deal", "449/450 is within 3% of ask on Round 1 -> deal via strong <=3%");
  assert.equal(turn449.finalOffer, usd449Pkr);
  assert.equal(
    formatSessionAmount(turn449.finalOffer!, {
      display_currency: "USD",
      fx_rate_snapshot: RATES_FROM_PKR,
    }),
    "$449"
  );
}

// 5. Counteroffer overshoot protection: concession crossing below offerAmount accepts at offerAmount
{
  const overshootSession = makeV2Session({
    currentAsk: 115000,
    reservationPrice: 100000,
    flexibilityBps: 5000, // 50% of 15,000 gap = 7,500 concession -> 107,500 <= 109,000 offer
  });
  const overshootTurn = processTurn({
    session: overshootSession,
    rounds: [],
    offerAmount: 109000, // reasonable, > 3% below ask (5.2%), >= floor
    tactic: "none",
    now: new Date(overshootSession.startedAt.getTime() + 10_000),
  });
  assert.equal(overshootTurn.statusAfter, "deal");
  assert.equal(overshootTurn.finalOffer, 109000);
  assert.equal(overshootTurn.askAfter, 109000);
  assert.equal(overshootTurn.counteroffer, null);
  assert.equal(overshootTurn.finalResult?.outcome, "deal");
  if (overshootTurn.finalResult?.scoreBreakdown.type === "deal") {
    assert.equal(overshootTurn.finalResult.scoreBreakdown.finalPrice, 109000);
  }
}

console.log("verify-v2-engine: all Batch 1B assertions passed");
