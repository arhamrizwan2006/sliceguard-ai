export type CountryCode =
  | "PK"
  | "US"
  | "GB"
  | "AE"
  | "SA"
  | "IN"
  | "CA"
  | "AU"
  | "EU";

export type CurrencyCode =
  | "PKR"
  | "USD"
  | "GBP"
  | "AED"
  | "SAR"
  | "INR"
  | "CAD"
  | "AUD"
  | "EUR";

export const ALLOWED_CURRENCIES: readonly CurrencyCode[] = [
  "PKR",
  "USD",
  "GBP",
  "AED",
  "SAR",
  "INR",
  "CAD",
  "AUD",
  "EUR",
] as const;

export const COUNTRY_TO_CURRENCY: Record<CountryCode, CurrencyCode> = {
  PK: "PKR",
  US: "USD",
  GB: "GBP",
  AE: "AED",
  SA: "SAR",
  IN: "INR",
  CA: "CAD",
  AU: "AUD",
  EU: "EUR",
};

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  PKR: "Rs. ",
  USD: "$",
  GBP: "£",
  AED: "AED ",
  SAR: "SAR ",
  INR: "₹",
  CAD: "C$",
  AUD: "A$",
  EUR: "€",
};

export const COUNTRY_OPTIONS: ReadonlyArray<{
  country: CountryCode;
  label: string;
  currency: CurrencyCode;
  symbol: string;
}> = [
  { country: "PK", label: "Pakistan (PKR)", currency: "PKR", symbol: "Rs. " },
  { country: "US", label: "United States (USD)", currency: "USD", symbol: "$" },
  { country: "GB", label: "United Kingdom (GBP)", currency: "GBP", symbol: "£" },
  { country: "AE", label: "United Arab Emirates (AED)", currency: "AED", symbol: "AED " },
  { country: "SA", label: "Saudi Arabia (SAR)", currency: "SAR", symbol: "SAR " },
  { country: "IN", label: "India (INR)", currency: "INR", symbol: "₹" },
  { country: "CA", label: "Canada (CAD)", currency: "CAD", symbol: "C$" },
  { country: "AU", label: "Australia (AUD)", currency: "AUD", symbol: "A$" },
  { country: "EU", label: "European Union (EUR)", currency: "EUR", symbol: "€" },
];

// Fixed conversion rates from 1 PKR to target currency, calibrated so
// 125,000 PKR rounds to: PKR 125,000, USD $450, GBP £350, AED 1,660,
// SAR 1,700, INR ₹41,890, CAD C$640, AUD A$690, EUR €420.
export const RATES_FROM_PKR: Record<CurrencyCode, number> = {
  PKR: 1,
  USD: 0.0036,
  GBP: 0.0028,
  AED: 0.01328,
  SAR: 0.0136,
  INR: 0.33512,
  CAD: 0.00512,
  AUD: 0.00552,
  EUR: 0.00336,
};

export function isValidCountry(value: unknown): value is CountryCode {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(COUNTRY_TO_CURRENCY, value)
  );
}

export function isValidCurrency(value: unknown): value is CurrencyCode {
  return (
    typeof value === "string" &&
    (ALLOWED_CURRENCIES as readonly string[]).includes(value)
  );
}

export function isValidCountryCurrencyPair(
  country: unknown,
  currency: unknown
): boolean {
  if (!isValidCountry(country) || !isValidCurrency(currency)) {
    return false;
  }
  return COUNTRY_TO_CURRENCY[country] === currency;
}

export function roundToNearest10(val: number): number {
  return Math.round(val / 10) * 10;
}

export function computeDisplayPrices(
  pkrAmount: number
): Record<CurrencyCode, number> {
  const out = {} as Record<CurrencyCode, number>;
  for (const code of ALLOWED_CURRENCIES) {
    out[code] = roundToNearest10(pkrAmount * RATES_FROM_PKR[code]);
  }
  return out;
}

export function formatCurrencyAmount(
  localAmount: number,
  currency: CurrencyCode
): string {
  const symbol = CURRENCY_SYMBOLS[currency];
  return `${symbol}${Math.round(localAmount).toLocaleString("en-US")}`;
}

export function formatDisplayPrice(
  pkrAmount: number,
  currency: CurrencyCode,
  hardcodedPrices?: Partial<Record<CurrencyCode, number>>
): string {
  const preset = hardcodedPrices?.[currency];
  const value =
    typeof preset === "number" && Number.isFinite(preset)
      ? preset
      : roundToNearest10(pkrAmount * RATES_FROM_PKR[currency]);
  return formatCurrencyAmount(value, currency);
}

export function formatSessionAmount(
  amount: number,
  session: {
    display_currency?: string | null;
    fx_rate_snapshot?: Record<string, number> | null;
  }
): string {
  const snapshot = session.fx_rate_snapshot;
  const isLegacy = !snapshot || Object.keys(snapshot).length === 0;
  if (isLegacy) {
    const legacyDollars = Math.round(amount / 100);
    return `$${legacyDollars.toLocaleString("en-US")}`;
  }

  const currency: CurrencyCode = isValidCurrency(session.display_currency)
    ? session.display_currency
    : "PKR";
  const rate =
    typeof snapshot[currency] === "number" && snapshot[currency] > 0
      ? snapshot[currency]
      : RATES_FROM_PKR[currency];

  const localAmount = Math.round(amount * rate);
  return formatCurrencyAmount(localAmount, currency);
}

export function localOfferToPkr(
  localAmount: number,
  currency: CurrencyCode,
  snapshotRates?: Partial<Record<CurrencyCode, number>>
): number {
  if (currency === "PKR") {
    return Math.round(localAmount);
  }
  const rate =
    snapshotRates &&
    typeof snapshotRates[currency] === "number" &&
    snapshotRates[currency]! > 0
      ? snapshotRates[currency]!
      : RATES_FROM_PKR[currency];
  return Math.round(localAmount / rate);
}

export function resolveOfferToPkr(params: {
  localAmount: number;
  currency: CurrencyCode;
  canonicalPkrPrice: number;
  displayedLocalPrice: number;
  snapshotRates?: Partial<Record<CurrencyCode, number>>;
}): number {
  const {
    localAmount,
    currency,
    canonicalPkrPrice,
    displayedLocalPrice,
    snapshotRates,
  } = params;

  if (localAmount === displayedLocalPrice) {
    return canonicalPkrPrice;
  }

  return localOfferToPkr(localAmount, currency, snapshotRates);
}
