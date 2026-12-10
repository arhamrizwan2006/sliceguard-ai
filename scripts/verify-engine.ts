import assert from "node:assert/strict";
import {
  classifyOffer,
  computeConcessionCents,
  computeDealScore,
  computeProcessScore,
  generateHiddenSessionParams,
  processTurn,
  type HistoricalRound,
  type ScenarioConfig,
  type SessionState,
} from "../src/lib/engine";

function makeSession(overrides: Partial<SessionState> = {}): SessionState {
  const startedAt = new Date("2026-12-09T10:00:00.000Z");
  return {
    id: "00000000-0000-4000-8000-000000000001",
    scenarioId: "urgent-student",
    persona: "Urgent Student",
    sellerName: "Leo Park",
    listingTitle: "Used iPhone 14",
    status: "active",
    listPrice: 45000,
    reservationPrice: 34000,
    currentAsk: 45000,
    flexibilityBps: 3600,
    patience: 100,
    maxRounds: 6,
    currentRound: 0,
    startedAt,
    expiresAt: new Date(startedAt.getTime() + 240_000),
    lastTurnAt: startedAt,
    ...overrides,
  };
}

// 1. Hidden session params generation bounds
const studentConfig: ScenarioConfig = {
  sellerName: "Leo Park",
  deviceSpecs: "iPhone 14",
  sellerBio: "Student",
  openingMessage: "Hi",
  listPriceCents: 45000,
  minBandPct: 0.72,
  maxBandPct: 0.77,
  baseFlexibility: 0.36,
};
for (let i = 0; i < 50; i++) {
  const params = generateHiddenSessionParams(studentConfig);
  assert.equal(params.reservationPrice % 100, 0, "whole dollar floor");
  assert.ok(params.reservationPrice >= 32400 && params.reservationPrice <= 34600);
  assert.ok(params.reservationPrice < 45000);
  assert.ok(params.flexibilityBps >= 3240 && params.flexibilityBps <= 3960);
}

// 2. Lowball defensive mode (O < 0.82 * P_min -> -30 patience, r * 0.85)
{
  const session = makeSession();
  const res = processTurn({
    session,
    rounds: [],
    offerAmount: 25000, // 0.82 * 34000 = 27880 -> extremely_low
    tactic: "none",
    now: new Date(session.startedAt.getTime() + 10_000),
  });
  assert.equal(res.classification, "extremely_low");
  assert.equal(res.patienceAfter, 70);
  assert.equal(res.askAfter, 45000);
  assert.equal(res.flexibilityBpsAfter, Math.round(3600 * 0.85));
  assert.equal(res.eventFlags.defensiveModeTriggered, true);
}

// 3. Reversal & Repeated Identical Offer precedence
{
  const session = makeSession({ currentRound: 1, patience: 90, currentAsk: 42000 });
  const r1: HistoricalRound = {
    roundNumber: 1,
    offerAmount: 30000,
    tactic: "none",
    classification: "low",
    counteroffer: 42000,
    patienceAfter: 90,
    askAfter: 42000,
    eventFlags: {
      immediateAcceptance: false,
      zeroGapAcceptance: false,
      strongWithinThreePctAcceptance: false,
      round6BelowAskAcceptance: false,
      reversal: false,
      reversalDropRatio: null,
      repeatedOffer: false,
      defensiveModeTriggered: false,
      responseDelayed: false,
      consecutiveTacticRepeat: false,
      belowFloorBluff: false,
      repeatedBelowFloorBluff: false,
      tacticAppropriateForScoring: false,
      tacticMultiplier: 1,
      movementMultiplier: 1,
      patienceDelta: -10,
      concessionCents: 3000,
    },
  };

  // Reversal <= 10% (30000 -> 28000, drop 6.67%) -> -5 patience (NOT -15 low)
  const revSmall = processTurn({
    session,
    rounds: [r1],
    offerAmount: 28000,
    tactic: "none",
    now: new Date(session.lastTurnAt.getTime() + 5_000),
  });
  assert.equal(revSmall.eventFlags.reversal, true);
  assert.equal(revSmall.patienceAfter, 85);
  assert.equal(revSmall.askAfter, 42000);

  // Reversal > 10% (30000 -> 20000, drop 33.3%) -> -12 patience (NOT -30 extremely_low, NO defensive mode)
  const revLarge = processTurn({
    session,
    rounds: [r1],
    offerAmount: 20000,
    tactic: "none",
    now: new Date(session.lastTurnAt.getTime() + 5_000),
  });
  assert.equal(revLarge.eventFlags.reversal, true);
  assert.equal(revLarge.patienceAfter, 78);
  assert.equal(revLarge.eventFlags.defensiveModeTriggered, false);

  // Repeated identical offer (30000 -> 30000) -> -15 patience
  const rep = processTurn({
    session,
    rounds: [r1],
    offerAmount: 30000,
    tactic: "justify_value",
    now: new Date(session.lastTurnAt.getTime() + 5_000),
  });
  assert.equal(rep.eventFlags.repeatedOffer, true);
  assert.equal(rep.patienceAfter, 75);
  assert.equal(rep.eventFlags.tacticAppropriateForScoring, false);
}

// 4. Repeated below-floor walk_away_bluff (-20 on 2nd use) + 45s delay (-3)
{
  const session = makeSession({ currentRound: 1, patience: 85, timedChallenge: true });
  const r1: HistoricalRound = {
    roundNumber: 1,
    offerAmount: 30000,
    tactic: "walk_away_bluff",
    classification: "low",
    counteroffer: 45000,
    patienceAfter: 85,
    askAfter: 45000,
    eventFlags: {
      immediateAcceptance: false,
      zeroGapAcceptance: false,
      strongWithinThreePctAcceptance: false,
      round6BelowAskAcceptance: false,
      reversal: false,
      reversalDropRatio: null,
      repeatedOffer: false,
      defensiveModeTriggered: false,
      responseDelayed: false,
      consecutiveTacticRepeat: false,
      belowFloorBluff: true,
      repeatedBelowFloorBluff: false,
      tacticAppropriateForScoring: false,
      tacticMultiplier: 1,
      movementMultiplier: 1,
      patienceDelta: -15,
      concessionCents: 0,
    },
  };

  const r2 = processTurn({
    session,
    rounds: [r1],
    offerAmount: 32000, // still < 34000 (low), so -15 low -20 repeated bluff -3 delay = -38
    tactic: "walk_away_bluff",
    now: new Date(session.lastTurnAt.getTime() + 50_000),
  });
  assert.equal(r2.eventFlags.responseDelayed, true);
  assert.equal(r2.eventFlags.repeatedBelowFloorBluff, true);
  assert.equal(r2.patienceAfter, 47);
}

// 5. Concession minimum $5 (500 cents) bounded by remaining gap
{
  const c1 = computeConcessionCents({
    currentAsk: 34800,
    reservationPrice: 34000,
    flexibilityBps: 1800,
    movementMultiplier: 0.75,
    tacticMultiplier: 1.0,
  });
  assert.equal(c1, 500);

  const c2 = computeConcessionCents({
    currentAsk: 34300,
    reservationPrice: 34000,
    flexibilityBps: 1800,
    movementMultiplier: 0.75,
    tacticMultiplier: 1.0,
  });
  assert.equal(c2, 300);
}

// 6. Round 6 3-condition rule (overrides 3% strong offer rule!)
{
  // currentAsk = 40000, P_min = 34000, G = 6000. 5% of G = 300 -> floor = 39700.
  // Offer 39500 is within 3% of 40000 ((40000 - 39500)/40000 = 1.25% <= 3%) and strong,
  // YET on Round 6 it FAILS condition 3 (39500 < 39700)!
  const session = makeSession({
    currentRound: 5,
    currentAsk: 40000,
    patience: 60,
  });
  const failR6 = processTurn({
    session,
    rounds: [],
    offerAmount: 39500,
    tactic: "none",
    now: new Date(session.lastTurnAt.getTime() + 10_000),
  });
  assert.equal(failR6.statusAfter, "walked_away");
  assert.equal(failR6.finalResult?.outcome, "walked_away");

  // Offer 39700 (rounded whole dollar >= 39700) with H_after = 60 - 5 = 55 >= 15 -> DEAL!
  const passR6 = processTurn({
    session,
    rounds: [],
    offerAmount: 39700,
    tactic: "none",
    now: new Date(session.lastTurnAt.getTime() + 10_000),
  });
  assert.equal(passR6.statusAfter, "deal");
  assert.equal(passR6.finalOffer, 39700);
  assert.equal(passR6.eventFlags.round6BelowAskAcceptance, true);

  // If patience starts at 18 and strong offer deducts 5 -> H = 13 < 15 -> WALKED AWAY!
  const lowPatienceSession = makeSession({
    currentRound: 5,
    currentAsk: 40000,
    patience: 18,
  });
  const failPatienceR6 = processTurn({
    session: lowPatienceSession,
    rounds: [],
    offerAmount: 39700,
    tactic: "none",
    now: new Date(lowPatienceSession.lastTurnAt.getTime() + 10_000),
  });
  assert.equal(failPatienceR6.statusAfter, "walked_away");
}

// 7. Zero-round expiry Process Score = 0, Deal Score bounds
{
  const zeroExpiry = computeProcessScore({
    status: "expired",
    listPrice: 45000,
    reservationPrice: 34000,
    patienceFinal: 100,
    rounds: [],
  });
  assert.equal(zeroExpiry.total, 0);

  const startedAt = new Date("2026-12-09T10:00:00.000Z");
  const dealScore = computeDealScore({
    listPrice: 45000,
    reservationPrice: 34000,
    finalPrice: 34000,
    patienceFinal: 100,
    roundClosed: 1,
    expiresAt: new Date(startedAt.getTime() + 240_000),
    endedAt: startedAt,
  });
  assert.equal(dealScore.total, 100);
  assert.equal(classifyOffer(45000, 34000, 45000), "strong");
}

console.log("All HaggleLab negotiation engine checks passed!");
