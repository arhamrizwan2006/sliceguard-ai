// Regression test: patience-zero rule vs the 3% strong-offer acceptance,
// plus score totals equal the sum of their displayed components.
// Place this at scripts/verify-patience-zero.ts and run:
//   npx tsx scripts/verify-patience-zero.ts
import assert from "node:assert/strict";
import {
  computeDealScore,
  computeProcessScore,
  processTurn,
  type HistoricalRound,
  type RoundEventFlags,
  type SessionState,
} from "../src/lib/engine";

const now = new Date("2026-12-09T10:00:00Z");

function sessionWithPatience(patience: number): SessionState {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    scenarioId: "urgent-student",
    persona: "Urgent Student",
    sellerName: "Test Seller",
    listingTitle: "Used iPhone 14",
    status: "active",
    listPrice: 45000,
    reservationPrice: 33000,
    currentAsk: 33500, // gap = $5
    flexibilityBps: 3600,
    patience,
    maxRounds: 6,
    currentRound: 1,
    startedAt: new Date(now.getTime() - 60_000),
    expiresAt: new Date(now.getTime() + 180_000),
    lastTurnAt: new Date(now.getTime() - 10_000), // under 45s: no delay penalty
  };
}

const previousRound: HistoricalRound = {
  roundNumber: 1,
  offerAmount: 30000,
  tactic: "none",
  classification: "low",
  counteroffer: 33500,
  patienceAfter: 5,
  askAfter: 33500,
  eventFlags: {} as RoundEventFlags,
};

// Strong offer within 3% of ask, below the ask: 33400 vs ask 33500, floor 33000.
// Strong penalty is 5 patience.

// A: patience 5 -> 0 after the penalty -> seller must walk away, not accept.
const a = processTurn({
  session: sessionWithPatience(5),
  rounds: [previousRound],
  offerAmount: 33400,
  tactic: "none",
  now,
});
assert.equal(a.statusAfter, "walked_away", "patience 0 must walk away");
assert.equal(a.patienceAfter, 0);
assert.equal(a.finalOffer, null);
assert.notEqual(a.processScore, null);
assert.equal(a.dealScore, null);

// B: patience 6 -> 1 after the penalty -> still accepts.
const b = processTurn({
  session: sessionWithPatience(6),
  rounds: [previousRound],
  offerAmount: 33400,
  tactic: "none",
  now,
});
assert.equal(b.statusAfter, "deal", "patience 1 must still accept");
assert.equal(b.patienceAfter, 1);
assert.equal(b.finalOffer, 33400);

// C: immediate acceptance (offer >= ask) is unaffected, even at patience 5.
const c = processTurn({
  session: sessionWithPatience(5),
  rounds: [previousRound],
  offerAmount: 33500,
  tactic: "none",
  now,
});
assert.equal(c.statusAfter, "deal", "offer at ask still accepts immediately");

// D: score totals equal the sum of their rounded components.
let seed = 12345;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

for (let i = 0; i < 3000; i++) {
  const list = 45000 + Math.floor(rnd() * 40) * 1000;
  const floor = Math.floor(list * (0.7 + rnd() * 0.2));
  const finalPrice = floor + Math.floor(rnd() * (list - floor));
  const deal = computeDealScore({
    listPrice: list,
    reservationPrice: floor,
    finalPrice,
    patienceFinal: Math.floor(rnd() * 101),
    roundClosed: 1 + Math.floor(rnd() * 6),
    expiresAt: new Date(now.getTime() + Math.floor(rnd() * 240) * 1000),
    endedAt: now,
  });
  assert.equal(deal.total, deal.quality + deal.rapport + deal.efficiency);
  assert.ok(deal.total >= 0 && deal.total <= 100);

  const rounds: HistoricalRound[] = Array.from(
    { length: 1 + Math.floor(rnd() * 6) },
    (_, k) => ({
      roundNumber: k + 1,
      offerAmount: Math.floor(floor * (0.6 + rnd() * 0.5)),
      tactic: rnd() < 0.5 ? "none" : "justify_value",
      classification: "low" as const,
      counteroffer: null,
      patienceAfter: 50,
      askAfter: list,
      eventFlags: { tacticAppropriateForScoring: rnd() < 0.5 } as RoundEventFlags,
    })
  );
  for (const status of ["walked_away", "expired"] as const) {
    const p = computeProcessScore({
      status,
      listPrice: list,
      reservationPrice: floor,
      patienceFinal: Math.floor(rnd() * 101),
      rounds,
    });
    const expected = Math.min(
      100,
      Math.max(
        0,
        p.offerProgression + p.patienceManagement + p.tacticQuality - p.expirationPenalty
      )
    );
    assert.equal(p.total, expected);
  }
}

console.log("verify-patience-zero: all assertions passed");
