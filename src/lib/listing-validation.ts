import {
  computeDisplayPrices,
  isValidCurrency,
  localOfferToPkr,
  RATES_FROM_PKR,
  type CurrencyCode,
} from "./currency";
import type { ScenarioConfig } from "./engine";
import {
  GENERAL_CATEGORIES,
  getCategoryDefaultImage,
  getPersonaMeta,
  normalizePersonaKey,
  type GeneralCategory,
  type SellerPersonaMeta,
} from "./marketplace";

const MAX_DATA_IMAGE_BYTES = 500 * 1024;
const ALLOWED_CATEGORIES_SET = new Set<string>(GENERAL_CATEGORIES);

function sanitizeStringArray(input: unknown): string[] | null {
  if (input === undefined || input === null) {
    return [];
  }
  if (!Array.isArray(input) || input.length > 5) {
    return null;
  }
  const cleaned: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") {
      return null;
    }
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > 120) {
      return null;
    }
    cleaned.push(trimmed);
  }
  return cleaned;
}

function sanitizeImageUrls(
  input: unknown,
  category: GeneralCategory
): { urls: string[] } | { error: string } {
  if (input === undefined || input === null) {
    return { urls: [getCategoryDefaultImage(category)] };
  }
  if (!Array.isArray(input)) {
    return { error: "imageUrls must be an array of up to 3 images." };
  }
  if (input.length === 0) {
    return { urls: [getCategoryDefaultImage(category)] };
  }
  if (input.length > 3) {
    return { error: "You can attach up to 3 product photos." };
  }

  const cleaned: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") {
      return { error: "Each photo must be a valid image string." };
    }
    const trimmed = item.trim();
    if (!trimmed) {
      continue;
    }
    if (trimmed.startsWith("data:image/")) {
      const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(
        trimmed
      );
      if (!match) {
        return {
          error:
            "Uploaded photos must be JPEG, PNG, or WebP base64 data URLs.",
        };
      }
      const approxBytes = Math.ceil((match[2].length * 3) / 4);
      if (approxBytes > MAX_DATA_IMAGE_BYTES) {
        return {
          error: "Each uploaded photo must be 500KB or smaller.",
        };
      }
      cleaned.push(trimmed);
    } else if (
      trimmed.startsWith("https://") ||
      trimmed.startsWith("/images/listings/")
    ) {
      if (trimmed.length > 1000) {
        return { error: "Image URL is too long." };
      }
      cleaned.push(trimmed);
    } else {
      return {
        error: "Photos must be uploaded images or HTTPS image URLs.",
      };
    }
  }

  if (cleaned.length === 0) {
    return { urls: [getCategoryDefaultImage(category)] };
  }
  return { urls: cleaned };
}

export interface ValidatedListingPayload {
  trimmedTitle: string;
  category: GeneralCategory;
  trimmedCondition: string;
  chosenCurrency: CurrencyCode;
  roundedLocalPrice: number;
  askingPricePkr: number;
  floorPricePkr: number;
  displayPrices: Record<CurrencyCode, number>;
  preset: SellerPersonaMeta;
  cleanDefects: string[];
  cleanMissing: string[];
  trimmedNotes: string;
  description: string;
  config: ScenarioConfig;
  imageUrls: string[];
  primaryImageUrl: string;
  scenarioName: string;
}

export function validateListingBody(
  body: Record<string, unknown>
): { data: ValidatedListingPayload } | { error: string } {
  const {
    title,
    category,
    condition,
    askingPriceLocal,
    currency,
    personaPreset,
    defects,
    missingAccessories,
    notes,
    imageUrls,
  } = body;

  const trimmedTitle = typeof title === "string" ? title.trim() : "";
  if (trimmedTitle.length < 3 || trimmedTitle.length > 80) {
    return { error: "Item title must be between 3 and 80 characters." };
  }

  if (typeof category !== "string" || !ALLOWED_CATEGORIES_SET.has(category)) {
    return { error: "Please select a valid category." };
  }
  const typedCategory = category as GeneralCategory;

  const trimmedCondition = typeof condition === "string" ? condition.trim() : "";
  if (trimmedCondition.length < 2 || trimmedCondition.length > 60) {
    return { error: "Condition must be between 2 and 60 characters." };
  }

  if (typeof currency !== "string" || !isValidCurrency(currency)) {
    return { error: "Unsupported currency code." };
  }
  const chosenCurrency: CurrencyCode = currency;

  if (
    typeof askingPriceLocal !== "number" ||
    !Number.isFinite(askingPriceLocal) ||
    askingPriceLocal <= 0
  ) {
    return { error: "Asking price must be a positive number." };
  }

  if (typeof personaPreset !== "string" || !personaPreset.trim()) {
    return { error: "Invalid seller type." };
  }
  const personaKey = normalizePersonaKey(personaPreset);
  const preset = getPersonaMeta(personaKey);

  const cleanDefects = sanitizeStringArray(defects);
  if (cleanDefects === null) {
    return { error: "defects must be an array of up to 5 non-empty strings." };
  }

  const cleanMissing = sanitizeStringArray(missingAccessories);
  if (cleanMissing === null) {
    return {
      error: "missingAccessories must be an array of up to 5 non-empty strings.",
    };
  }

  const imageCheck = sanitizeImageUrls(imageUrls, typedCategory);
  if ("error" in imageCheck) {
    return { error: imageCheck.error };
  }

  const trimmedNotes =
    typeof notes === "string" ? notes.trim().slice(0, 400) : "";

  const roundedLocalPrice = Math.max(1, Math.round(askingPriceLocal));
  const askingPricePkr = localOfferToPkr(roundedLocalPrice, chosenCurrency);

  if (!Number.isSafeInteger(askingPricePkr) || askingPricePkr < 200) {
    return { error: "Asking price is too small to negotiate." };
  }

  const pct =
    preset.minBandPct +
    Math.random() * (preset.maxBandPct - preset.minBandPct);
  let floorPricePkr = Math.round((askingPricePkr * pct) / 100) * 100;
  if (floorPricePkr >= askingPricePkr) {
    floorPricePkr = Math.max(1, askingPricePkr - 100);
  }
  if (floorPricePkr <= 0) {
    floorPricePkr = Math.max(1, askingPricePkr - 1);
  }

  const displayPrices = computeDisplayPrices(askingPricePkr);
  displayPrices[chosenCurrency] = roundedLocalPrice;

  const listPriceCents = Math.max(
    200,
    Math.round(askingPricePkr * RATES_FROM_PKR.USD) * 100
  );

  const description =
    trimmedNotes ||
    `${trimmedTitle} (${trimmedCondition}) listed by ${preset.defaultSellerName}.`;

  const openingMessage =
    preset.key === "quick_seller"
      ? `Hey! Thanks for messaging about the ${trimmedTitle}. ${
          trimmedNotes || `It's in ${trimmedCondition} condition.`
        } Looking for a quick sale—what's your offer?`
      : preset.key === "retail_shop"
      ? `Welcome! This ${trimmedTitle} (${trimmedCondition}) is priced on shop quality. ${
          trimmedNotes ? `${trimmedNotes} ` : ""
        }Let me know your offer.`
      : preset.key === "wholesale_bulk"
      ? `You're looking at ${trimmedTitle} (${trimmedCondition}). ${
          trimmedNotes ? `${trimmedNotes} ` : ""
        }Bring a strong, decisive offer and we can talk numbers.`
      : preset.key === "collector_enthusiast"
      ? `Hi! I've cared for this ${trimmedTitle} (${trimmedCondition}) carefully. ${
          trimmedNotes ? `${trimmedNotes} ` : ""
        }Happy to consider fair offers.`
      : preset.key === "flipper_reseller"
      ? `${trimmedTitle} (${trimmedCondition}) priced to current market comps. ${
          trimmedNotes ? `${trimmedNotes} ` : ""
        }Send a realistic offer.`
      : `Thanks for messaging about the ${trimmedTitle} (${trimmedCondition}). ${
          trimmedNotes ? `${trimmedNotes} ` : ""
        }Feel free to make a fair offer.`;

  const config: ScenarioConfig = {
    sellerName: preset.defaultSellerName,
    deviceSpecs: `${trimmedTitle} · ${trimmedCondition}`,
    sellerBio: preset.sellerBio,
    openingMessage,
    listPriceCents,
    minBandPct: preset.minBandPct,
    maxBandPct: preset.maxBandPct,
    baseFlexibility: preset.baseFlexibility,
  };

  return {
    data: {
      trimmedTitle,
      category: typedCategory,
      trimmedCondition,
      chosenCurrency,
      roundedLocalPrice,
      askingPricePkr,
      floorPricePkr,
      displayPrices,
      preset,
      cleanDefects,
      cleanMissing,
      trimmedNotes,
      description,
      config,
      imageUrls: imageCheck.urls,
      primaryImageUrl: imageCheck.urls[0],
      scenarioName: `${preset.label} — ${trimmedTitle}`,
    },
  };
}
