import assert from "node:assert/strict";
import {
  ALLOWED_CURRENCIES,
  computeDisplayPrices,
  COUNTRY_TO_CURRENCY,
  formatDisplayPrice,
  formatSessionAmount,
  isValidCountryCurrencyPair,
  localOfferToPkr,
  RATES_FROM_PKR,
  resolveOfferToPkr,
  roundToNearest10,
  type CurrencyCode,
} from "../src/lib/currency";

// 1. Calibration check for 125,000 PKR across all 9 currencies
const expected125k: Record<CurrencyCode, number> = {
  PKR: 125000,
  USD: 450,
  GBP: 350,
  AED: 1660,
  SAR: 1700,
  INR: 41890,
  CAD: 640,
  AUD: 690,
  EUR: 420,
};

const expectedFormatted125k: Record<CurrencyCode, string> = {
  PKR: "Rs. 125,000",
  USD: "$450",
  GBP: "£350",
  AED: "AED 1,660",
  SAR: "SAR 1,700",
  INR: "₹41,890",
  CAD: "C$640",
  AUD: "A$690",
  EUR: "€420",
};

assert.equal(roundToNearest10(124994), 124990);
assert.equal(roundToNearest10(124995), 125000);

const display125k = computeDisplayPrices(125000);
for (const currency of ALLOWED_CURRENCIES) {
  assert.equal(
    display125k[currency],
    expected125k[currency],
    `computeDisplayPrices(125000) mismatch for ${currency}`
  );
  const formatted = formatDisplayPrice(125000, currency, display125k);
  assert.equal(
    formatted,
    expectedFormatted125k[currency],
    `formatDisplayPrice(125000) mismatch for ${currency}`
  );
  assert.equal(formatted.includes("≈"), false, "Must not include secondary PKR text");
}

// 2. Pair validation check
assert.equal(isValidCountryCurrencyPair("PK", "PKR"), true);
assert.equal(isValidCountryCurrencyPair("US", "USD"), true);
assert.equal(isValidCountryCurrencyPair("US", "PKR"), false);
assert.equal(isValidCountryCurrencyPair("GB", "EUR"), false);
assert.equal(COUNTRY_TO_CURRENCY.EU, "EUR");

// 3. Across ALL 9 currencies:
//    - Exact displayed asking price snaps to canonicalPkrPrice
//    - displayedLocalPrice - 1 and displayedLocalPrice + 1 do NOT snap
//    - Ordinary low offers convert deterministically via localOfferToPkr
for (const canonicalPkrPrice of [125000, 123456]) {
  for (const currency of ALLOWED_CURRENCIES) {
    const rate = RATES_FROM_PKR[currency];
    const displayedLocalPrice = roundToNearest10(canonicalPkrPrice * rate);

    const exactResolved = resolveOfferToPkr({
      localAmount: displayedLocalPrice,
      currency,
      canonicalPkrPrice,
      displayedLocalPrice,
      snapshotRates: RATES_FROM_PKR,
    });
    assert.equal(
      exactResolved,
      canonicalPkrPrice,
      `Exact displayed ask should snap to canonical PKR (${canonicalPkrPrice}) for ${currency}`
    );

    const minusOne = displayedLocalPrice - 1;
    const minusOneResolved = resolveOfferToPkr({
      localAmount: minusOne,
      currency,
      canonicalPkrPrice,
      displayedLocalPrice,
      snapshotRates: RATES_FROM_PKR,
    });
    assert.equal(
      minusOneResolved,
      localOfferToPkr(minusOne, currency, RATES_FROM_PKR),
      `displayedLocalPrice - 1 must use normal snapshot conversion for ${currency}`
    );
    if (canonicalPkrPrice === 125000) {
      assert.ok(
        minusOneResolved < canonicalPkrPrice,
        `displayedLocalPrice - 1 must stay strictly below 125000 PKR for ${currency}`
      );
    }

    const plusOne = displayedLocalPrice + 1;
    const plusOneResolved = resolveOfferToPkr({
      localAmount: plusOne,
      currency,
      canonicalPkrPrice,
      displayedLocalPrice,
      snapshotRates: RATES_FROM_PKR,
    });
    assert.equal(
      plusOneResolved,
      localOfferToPkr(plusOne, currency, RATES_FROM_PKR),
      `displayedLocalPrice + 1 must use normal snapshot conversion for ${currency}`
    );
    if (canonicalPkrPrice === 125000) {
      assert.ok(
        plusOneResolved > canonicalPkrPrice,
        `displayedLocalPrice + 1 must stay strictly above 125000 PKR for ${currency}`
      );
    }

    const lowLocal = Math.max(1, Math.floor(displayedLocalPrice * 0.72));
    const lowResolved = resolveOfferToPkr({
      localAmount: lowLocal,
      currency,
      canonicalPkrPrice,
      displayedLocalPrice,
      snapshotRates: RATES_FROM_PKR,
    });
    assert.equal(
      lowResolved,
      Math.round(lowLocal / rate),
      `Ordinary low offer must convert deterministically for ${currency}`
    );
  }
}

// 4. Legacy session regression test vs v2 populated snapshot
assert.equal(
  formatSessionAmount(45000, { display_currency: "USD", fx_rate_snapshot: {} }),
  "$450",
  "Legacy empty snapshot must format USD cents as $450"
);
assert.equal(
  formatSessionAmount(45000, { display_currency: "PKR", fx_rate_snapshot: null }),
  "$450",
  "Legacy null snapshot must format USD cents as $450"
);
assert.equal(
  formatSessionAmount(125000, {
    display_currency: "USD",
    fx_rate_snapshot: RATES_FROM_PKR,
  }),
  "$450",
  "Populated snapshot must convert canonical PKR using snapshot"
);
assert.equal(
  formatSessionAmount(125000, {
    display_currency: "PKR",
    fx_rate_snapshot: RATES_FROM_PKR,
  }),
  "Rs. 125,000",
  "Populated snapshot PKR session must format as Rs. 125,000"
);
const customUsdOfferPkr = localOfferToPkr(449, "USD", RATES_FROM_PKR);
assert.equal(
  formatSessionAmount(customUsdOfferPkr, {
    display_currency: "USD",
    fx_rate_snapshot: RATES_FROM_PKR,
  }),
  "$449",
  "Round-trip local -> PKR -> formatted local must preserve exact integer amount"
);

console.log("verify-currency: all 9-currency and legacy assertions passed");
